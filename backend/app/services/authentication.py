"""Authentication lookup and secret-safe diagnostics."""

from dataclasses import dataclass

from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models as m
from ..diagnostics import emit_diagnostic
from ..security import verify_password


@dataclass(frozen=True)
class AuthenticationResult:
    user: m.User | None
    reason: str | None = None


def authenticate_user(db: Session, email: str, password: str) -> AuthenticationResult:
    """Find and verify one account without exposing which check failed."""
    matches = db.query(m.User).filter(func.lower(m.User.email) == email.lower()).limit(2).all()
    if len(matches) > 1:
        emit_diagnostic(
            "auth_login", user_found=True, user_match_count=2, account_active=None,
            password_verified=None, role=None, vasp_membership="ambiguous",
            decision="rejected", reason="ambiguous_email",
        )
        return AuthenticationResult(None, "ambiguous_email")
    if not matches:
        emit_diagnostic(
            "auth_login", user_found=False, user_match_count=0, account_active=None,
            password_verified=None, role=None, vasp_membership="not_checked",
            decision="rejected", reason="user_not_found",
        )
        return AuthenticationResult(None, "user_not_found")

    user = matches[0]
    role_name = user.role.name if user.role else None
    safe_role = role_name if role_name in {"ADMIN", "VASP"} else "OTHER"
    if safe_role == "ADMIN":
        membership = "not_required"
    elif safe_role == "VASP":
        member_vasp = db.get(m.VASP, user.vasp_id) if user.vasp_id is not None else None
        membership = (
            "active" if member_vasp and member_vasp.status == "ACTIVE" else
            "inactive_vasp" if member_vasp else
            "unassigned" if user.vasp_id is None else "missing_vasp"
        )
    else:
        membership = "not_checked"

    if not user.is_active:
        emit_diagnostic(
            "auth_login", user_found=True, user_match_count=1, account_active=False,
            password_verified=None, role=safe_role, vasp_membership=membership,
            decision="rejected", reason="inactive_account",
        )
        return AuthenticationResult(None, "inactive_account")
    try:
        password_verified = verify_password(password, user.password_hash)
    except Exception:
        emit_diagnostic(
            "auth_login", user_found=True, user_match_count=1, account_active=True,
            password_verified=False, role=safe_role, vasp_membership=membership,
            decision="rejected", reason="password_verification_error",
        )
        return AuthenticationResult(None, "password_verification_error")
    if not password_verified:
        emit_diagnostic(
            "auth_login", user_found=True, user_match_count=1, account_active=True,
            password_verified=False, role=safe_role, vasp_membership=membership,
            decision="rejected", reason="invalid_password",
        )
        return AuthenticationResult(None, "invalid_password")

    emit_diagnostic(
        "auth_login", user_found=True, user_match_count=1, account_active=True,
        password_verified=True, role=safe_role, vasp_membership=membership,
        decision="accepted", reason="credentials_valid",
    )
    return AuthenticationResult(user)
