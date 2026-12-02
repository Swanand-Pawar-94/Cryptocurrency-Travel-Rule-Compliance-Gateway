"""Explicit, additive provisioning for the three fictional demo identities."""
from pydantic import BaseModel, EmailStr, Field, ValidationError
from sqlalchemy import func, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import models as m
from ..security import hash_password, verify_password
from ..diagnostics import emit_diagnostic


_PROVISIONING_LOCK_NAMESPACE = 0x4E535452  # ASCII "NSTR"
_PROVISIONING_LOCK_ID = 2


class _AccountCredential(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)


class ProvisioningConfigurationError(ValueError):
    pass


class ProvisioningConflict(ValueError):
    pass


def _credentials(settings) -> dict[str, _AccountCredential]:
    configured = {
        "admin": (settings.demo_admin_email, settings.demo_admin_password),
        "alpha": (settings.demo_alpha_email, settings.demo_alpha_password),
        "beta": (settings.demo_beta_email, settings.demo_beta_password),
    }
    try:
        validated = {
            key: _AccountCredential(
                email=email,
                password=password.get_secret_value() if password is not None else "",
            )
            for key, (email, password) in configured.items()
        }
    except (ValidationError, AttributeError, TypeError) as exc:
        raise ProvisioningConfigurationError(
            "All three demo emails and passwords must be configured; passwords must be 12–128 characters."
        ) from exc

    normalized_emails = [credential.email.lower() for credential in validated.values()]
    normalized_passwords = [credential.password for credential in validated.values()]
    if len(set(normalized_emails)) != 3:
        raise ProvisioningConfigurationError("The three demo account emails must be distinct.")
    if len(set(normalized_passwords)) != 3:
        raise ProvisioningConfigurationError("Use a different password for each demo account.")
    return validated


def provision_demo_accounts(db: Session, settings) -> dict:
    """Create missing demo accounts and active VASPs without mutating existing rows."""
    credentials = _credentials(settings)
    account_specs = (
        ("admin", "ADMIN", None),
        ("alpha", "VASP", "ALPHA-DEMO-001"),
        ("beta", "VASP", "BETA-DEMO-001"),
    )
    vasp_specs = (
        ("ALPHA-DEMO-001", "Exchange Alpha", "US"),
        ("BETA-DEMO-001", "Exchange Beta", "GB"),
    )

    try:
        with db.begin():
            if db.bind.dialect.name == "postgresql":
                db.execute(
                    text("SELECT pg_advisory_xact_lock(:namespace, :lock_id)"),
                    {"namespace": _PROVISIONING_LOCK_NAMESPACE, "lock_id": _PROVISIONING_LOCK_ID},
                )

            roles = {}
            for role_name in ("ADMIN", "VASP"):
                role = db.query(m.Role).filter_by(name=role_name).one_or_none()
                if role is None:
                    role = m.Role(name=role_name)
                    db.add(role)
                roles[role_name] = role
            db.flush()

            vasps = {}
            vasp_results = {}
            for identifier, name, jurisdiction in vasp_specs:
                vasp = db.query(m.VASP).filter_by(identifier=identifier).one_or_none()
                if vasp is not None:
                    if vasp.status != "ACTIVE" or vasp.name != name or vasp.jurisdiction != jurisdiction:
                        raise ProvisioningConflict(
                            "A demo VASP identifier already exists with conflicting details; existing VASP records were left unchanged."
                        )
                    vasps[identifier] = vasp
                    vasp_results[identifier] = "existing_active"
                else:
                    vasp = m.VASP(
                        identifier=identifier,
                        name=name,
                        jurisdiction=jurisdiction,
                        status="ACTIVE",
                    )
                    db.add(vasp)
                    db.flush()
                    vasps[identifier] = vasp
                    vasp_results[identifier] = "created"

            account_results = {}
            configured_password_matches = {}
            account_roles = {}
            account_memberships = {}
            created_count = 0
            for key, role_name, vasp_identifier in account_specs:
                credential = credentials[key]
                email = credential.email.lower()
                expected_vasp_id = vasps[vasp_identifier].id if vasp_identifier else None
                matching_accounts = db.query(m.User).filter(func.lower(m.User.email) == email).all()
                if len(matching_accounts) > 1:
                    raise ProvisioningConflict(
                        "Multiple existing accounts match a demo email; existing accounts were left unchanged."
                    )
                account = matching_accounts[0] if matching_accounts else None
                if account is not None:
                    if not account.is_active or account.role.name != role_name:
                        raise ProvisioningConflict(
                            "An existing demo account is inactive or has a different role; existing accounts were left unchanged."
                        )
                    if vasp_identifier and account.vasp_id != expected_vasp_id:
                        raise ProvisioningConflict(
                            "An existing VASP account has a different membership; existing accounts were left unchanged."
                        )
                    if not vasp_identifier and account.vasp_id is not None:
                        raise ProvisioningConflict(
                            "An existing administrator account has VASP membership; existing accounts were left unchanged."
                        )
                    account_results[key] = "existing_unchanged"
                    account_roles[key] = role_name
                    account_memberships[key] = "none" if vasp_identifier is None else vasp_identifier
                    try:
                        configured_password_matches[key] = verify_password(credential.password, account.password_hash)
                    except Exception:
                        configured_password_matches[key] = False
                    continue

                account = m.User(
                    email=email,
                    password_hash=hash_password(credential.password),
                    role=roles[role_name],
                    vasp_id=expected_vasp_id,
                    is_active=True,
                )
                db.add(account)
                account_results[key] = "created"
                configured_password_matches[key] = True
                account_roles[key] = role_name
                account_memberships[key] = "none" if vasp_identifier is None else vasp_identifier
                created_count += 1

            db.add(m.AuditLog(
                action="DEMO_ACCOUNTS_PROVISIONED",
                resource_type="demo_provisioning",
                details={
                    "accounts_created": created_count,
                    "vasps_created": sum(result == "created" for result in vasp_results.values()),
                },
            ))

        # Emit outcomes only after commit. Logs intentionally omit emails,
        # passwords, hashes, tokens, and exception contents.
        for key, outcome in account_results.items():
            emit_diagnostic(
                "demo_account_provisioning",
                account_slot=key,
                outcome="created" if outcome == "created" else "skipped_existing",
                role=account_roles[key],
                membership=account_memberships[key],
                configured_password_matches=configured_password_matches[key],
            )
        for identifier, outcome in vasp_results.items():
            emit_diagnostic("demo_vasp_provisioning",vasp_identifier=identifier,outcome=outcome)

        return {
            "accounts": account_results,
            "vasps": vasp_results,
            "configured_credential_matches": configured_password_matches,
        }
    except IntegrityError as exc:
        raise ProvisioningConflict(
            "A concurrent provisioning conflict occurred; rerun after reviewing the existing records."
        ) from exc
