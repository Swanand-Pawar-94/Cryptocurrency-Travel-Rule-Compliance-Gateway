"""Create a repeatable, fictional Alpha-to-Beta demonstration through the API.

This module contains the API-backed idempotent fixture used only by the isolated
demo setup command. Direct CLI use is intentionally disabled so a caller cannot
accidentally seed the database configured in ``backend/.env``.
"""

from decimal import Decimal, ROUND_DOWN

from app.config import settings


def _expect(response, expected, action):
    if response.status_code not in expected:
        raise RuntimeError(f"Demo setup failed during {action} (HTTP {response.status_code}).")
    return response.json() if response.content else None


def _ensure_demo_vasp(client, admin_headers, identifier, name):
    response = client.get(f"/api/v1/vasps/{identifier}", headers=admin_headers)
    if response.status_code == 404:
        created = _expect(client.post("/api/v1/vasps", json={
            "identifier": identifier,
            "name": name,
            "jurisdiction": "US",
        }, headers=admin_headers), {201}, f"creating {identifier}")
        _expect(client.patch(f"/api/v1/vasps/{identifier}/status", params={"status": "ACTIVE"}, headers=admin_headers), {200}, f"activating {identifier}")
        return True
    current = _expect(response, {200}, f"checking {identifier}")
    if current["name"] != name:
        raise RuntimeError(f"{identifier} already exists with a different name; it was left unchanged.")
    if current["status"] != "ACTIVE":
        raise RuntimeError(f"{identifier} already exists but is not active; activate it explicitly before seeding demo data.")
    return False


def _ensure_member(client, admin_headers, email, password, identifier):
    email = email.strip().lower()
    users = _expect(client.get("/api/v1/users", params={"search": email}, headers=admin_headers), {200}, f"checking user {email}")
    matches = [item for item in users if item["email"].lower() == email]
    if matches:
        current = matches[0]
        if current["role"] != "VASP" or current["vasp_identifier"] != identifier or not current["is_active"]:
            raise RuntimeError(f"Existing account {email} is inactive or has a different role/membership; it was left unchanged.")
    else:
        _expect(client.post("/api/v1/users", json={
            "email": email,
            "password": password,
            "role": "VASP",
            "vasp_identifier": identifier,
        }, headers=admin_headers), {201}, f"creating user {email}")
    login = _expect(client.post("/api/v1/auth/login", json={"email": email, "password": password}), {200}, f"authenticating user {email}")
    return {"Authorization": f"Bearer {login['access_token']}"}


def _request_body(reference, amount, network):
    return {
        "receiving_vasp_identifier": "EXCHANGE-BETA",
        "asset": "BTC",
        "network": network,
        "amount": str(amount),
        "wallet_address": "bc1qfictionaldemowallet000000000000",
        "transaction_reference": reference,
        "originator": {
            "naturalPerson": {
                "name": {"nameIdentifier": [{"primaryIdentifier": "Demo Originator", "nameIdentifierType": "LEGL"}]},
                "customerIdentification": "DEMO-ORIGINATOR-01",
            }
        },
        "beneficiary": {
            "legalPerson": {
                "name": {"nameIdentifier": [{"legalPersonName": "Demo Beneficiary LLC", "legalPersonNameIdentifierType": "LEGL"}]},
                "customerNumber": "DEMO-BENEFICIARY-01",
            }
        },
    }


def _ensure_payload_access(client, admin_headers, beta_headers, request_id):
    events = _expect(client.get("/api/v1/audit", params={
        "search": request_id,
        "action": "IDENTITY_PAYLOAD_ACCESSED",
        "limit": 100,
    }, headers=admin_headers), {200}, "checking prior payload access")
    if any(item["resource_id"] == request_id for item in events):
        return
    _expect(client.get(f"/api/v1/compliance/requests/{request_id}/payload", headers=beta_headers), {200}, "accessing the protected receiver payload")


def _seed_case(client, admin_headers, alpha_headers, beta_headers, key, reference, amount, network, outcome):
    created = _expect(client.post("/api/v1/compliance/requests", json=_request_body(reference, amount, network), headers={
        **alpha_headers,
        "Idempotency-Key": key,
    }), {200, 201}, f"creating {outcome} exchange")
    request_id = created["request_id"]
    status = created["status"]
    if created.get("idempotent_replay"):
        # A receiver/admin may have advanced this demo request since the last
        # setup run. Preserve that decision and report its current server state.
        detail = _expect(client.get(f"/api/v1/compliance/requests/{request_id}", headers=alpha_headers), {200}, f"verifying existing {outcome} exchange")
        return {"request_id": request_id, "status": detail["status"]}

    _ensure_payload_access(client, admin_headers, beta_headers, request_id)

    if outcome == "normal":
        if status == "TRANSMITTED":
            decided = _expect(client.post(f"/api/v1/compliance/requests/{request_id}/decision", json={"status": "ACKNOWLEDGED"}, headers=beta_headers), {200}, "acknowledging normal exchange")
            status = decided["status"]
        if status != "ACKNOWLEDGED":
            raise RuntimeError("The normal demo exchange is no longer in its expected acknowledged state; no existing record was reset.")
    elif outcome == "awaiting_ack":
        if status != "TRANSMITTED":
            raise RuntimeError("The awaiting-acknowledgment demo exchange has already advanced; no existing record was reset.")
    elif outcome == "review-required":
        if status != "REVIEW_REQUIRED":
            raise RuntimeError("The review demo exchange did not receive the configured review-required status.")
    elif outcome == "rejected":
        if status in {"TRANSMITTED", "REVIEW_REQUIRED"}:
            decided = _expect(client.post(f"/api/v1/compliance/requests/{request_id}/decision", json={
                "status": "REJECTED",
                "note": "Fictional demo rejection for receiver workflow validation.",
            }, headers=beta_headers), {200}, "recording receiver rejection")
            status = decided["status"]
        if status != "REJECTED":
            raise RuntimeError("The rejection demo exchange is already in a different state; no existing record was reset.")
    elif outcome == "completed":
        if status in {"TRANSMITTED", "REVIEW_REQUIRED"}:
            decided = _expect(client.post(f"/api/v1/compliance/requests/{request_id}/decision", json={"status": "ACKNOWLEDGED"}, headers=beta_headers), {200}, "acknowledging completed exchange")
            status = decided["status"]
        if status == "ACKNOWLEDGED":
            completed = _expect(client.patch(f"/api/v1/compliance/requests/{request_id}/status", json={"status": "COMPLETED"}, headers=admin_headers), {200}, "completing the information exchange")
            status = completed["status"]
        if status != "COMPLETED":
            raise RuntimeError("The completion demo exchange is already in a different state; no existing record was reset.")
    else:
        raise ValueError(f"Unknown demo outcome: {outcome}")

    detail = _expect(client.get(f"/api/v1/compliance/requests/{request_id}", headers=alpha_headers), {200}, f"verifying {outcome} exchange")
    return {"request_id": request_id, "status": detail["status"]}


def seed_demo(client, admin_email, admin_password, alpha_email, alpha_password, beta_email, beta_password):
    """Run the demo setup against an API client, making repeated calls idempotent."""
    admin = _expect(client.post("/api/v1/auth/login", json={"email": admin_email.strip().lower(), "password": admin_password}), {200}, "authenticating administrator")
    admin_headers = {"Authorization": f"Bearer {admin['access_token']}"}
    admin_profile = _expect(client.get("/api/v1/auth/me", headers=admin_headers), {200}, "checking administrator role")
    if admin_profile["role"] != "ADMIN":
        raise RuntimeError("The configured account is not an administrator; demo data was not changed.")

    _ensure_demo_vasp(client, admin_headers, "EXCHANGE-ALPHA", "Exchange Alpha")
    _ensure_demo_vasp(client, admin_headers, "EXCHANGE-BETA", "Exchange Beta")
    alpha_headers = _ensure_member(client, admin_headers, alpha_email, alpha_password, "EXCHANGE-ALPHA")
    beta_headers = _ensure_member(client, admin_headers, beta_email, beta_password, "EXCHANGE-BETA")

    threshold = Decimal(str(settings.review_threshold_amount))
    normal_amount = min(Decimal("1"), threshold / 2).quantize(Decimal("0.0000000001"), rounding=ROUND_DOWN)
    if normal_amount <= 0 or normal_amount >= threshold:
        raise RuntimeError("REVIEW_THRESHOLD_AMOUNT is too small for a separate normal demo request; raise the local demo threshold before seeding.")

    cases = (
        ("phase5-demo-awaiting-ack-v1", "phase5-demo-awaiting-ack", normal_amount, "BITCOIN", "awaiting_ack"),
        ("phase4-demo-normal-v1", "phase4-demo-normal", normal_amount, "BITCOIN", "normal"),
        ("phase4-demo-review-v1", "phase4-demo-review", normal_amount, "UNSPECIFIED", "review-required"),
        ("phase4-demo-rejected-v1", "phase4-demo-rejected", normal_amount, "BITCOIN", "rejected"),
        ("phase4-demo-completed-v1", "phase4-demo-completed", normal_amount, "BITCOIN", "completed"),
    )
    results = {
        outcome: _seed_case(client, admin_headers, alpha_headers, beta_headers, key, reference, amount, network, outcome)
        for key, reference, amount, network, outcome in cases
    }
    invalid_reference = "phase5-demo-validation-failure"
    invalid_body = _request_body(invalid_reference, normal_amount, "BITCOIN")
    invalid_body["amount"] = "0"
    invalid = client.post("/api/v1/compliance/requests", json=invalid_body, headers={
        **alpha_headers,
        "Idempotency-Key": "phase5-demo-validation-failure-v1",
    })
    if invalid.status_code != 422:
        raise RuntimeError("The validation-failure demo check did not return HTTP 422.")
    persisted = _expect(client.get("/api/v1/compliance/requests", params={"search": invalid_reference, "direction": "SENT"}, headers=alpha_headers), {200}, "checking validation failure persistence")
    if persisted:
        raise RuntimeError("A rejected validation example unexpectedly created a persisted request.")
    results["validation_failure"] = {"http_status": invalid.status_code, "persisted": False}
    return results


def main():
    raise RuntimeError("Direct demo seeding is disabled. Run `python -m app.scripts.prepare_demo_environment` to target the isolated, Git-ignored demo database.")


if __name__ == "__main__":
    main()
