import os
import json
import hashlib
import tempfile
from pathlib import Path
from datetime import datetime, timezone
import pytest

_TEST_DATABASE_DIR=tempfile.TemporaryDirectory(prefix="travelrule-gateway-tests-")
_TEST_DATABASE_PATH=Path(_TEST_DATABASE_DIR.name)/"test-suite.db"
os.environ["DATABASE_URL"]=f"sqlite:///{_TEST_DATABASE_PATH.as_posix()}"
os.environ["APP_ENV"]="test"
os.environ["DEMO_SEED"]="true"
os.environ["BOOTSTRAP_ADMIN_EMAIL"]=""
os.environ["BOOTSTRAP_ADMIN_PASSWORD"]=""
VERCEL_PRODUCTION_ORIGIN="https://cryptocurrency-travel-rule-compliance-gateway-o0rgr1om.vercel.app"
VERCEL_CURRENT_ORIGIN="https://cryptocurrency-travel-rule-compliance-gateway-k4r08j32q.vercel.app"
os.environ["CORS_ORIGINS"]=f"{VERCEL_PRODUCTION_ORIGIN},{VERCEL_CURRENT_ORIGIN},http://localhost:5173,http://127.0.0.1:5173"
os.environ["JWT_SECRET"]="test-only-jwt-signing-secret-at-least-32-bytes"
from cryptography.fernet import Fernet
os.environ["ENCRYPTION_KEY"]=Fernet.generate_key().decode()
from fastapi.testclient import TestClient
from app.main import app
from app.db import Base, engine, SessionLocal
from app import models as m
from app.security import decrypt, verify_payload

NATURAL={"naturalPerson":{"name":{"nameIdentifier":[{"primaryIdentifier":"Doe","secondaryIdentifier":"Jane","nameIdentifierType":"LEGL"}]},"customerIdentification":"CUSTOMER-77"}}
LEGAL={"legalPerson":{"name":{"nameIdentifier":[{"legalPersonName":"Example LLC","legalPersonNameIdentifierType":"LEGL"}]},"customerNumber":"BETA-21"}}

@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(engine)

@pytest.fixture(scope="session",autouse=True)
def cleanup_isolated_test_database():
    yield
    engine.dispose()
    _TEST_DATABASE_DIR.cleanup()

def register_user(client,email):
    response=client.post("/api/v1/auth/register",json={"email":email,"mobile_number":"+14155552671","password":"a-very-secure-demo-password"})
    assert response.status_code==201, response.text
    token=client.post("/api/v1/auth/login",json={"email":email,"password":"a-very-secure-demo-password"}).json()["access_token"]
    return response.json()["id"],{"Authorization":f"Bearer {token}"}

def attach_user(user_id,vasp_identifier):
    with SessionLocal() as db:
        user=db.get(m.User,user_id); user.vasp_id=db.query(m.VASP).filter_by(identifier=vasp_identifier).one().id; db.commit()

def create_admin(client,email="admin@example.com",password="admin-password-long"):
    from app.security import hash_password
    with SessionLocal() as db:
        role=db.query(m.Role).filter_by(name="ADMIN").one()
        admin=m.User(email=email,password_hash=hash_password(password),role=role)
        db.add(admin); db.commit()
    response=client.post("/api/v1/auth/login",json={"email":email,"password":password})
    assert response.status_code==200,response.text
    return {"Authorization":f"Bearer {response.json()['access_token']}"}

DEMO_PROVISION_TEST_TOKEN="test-only-demo-provisioning-token-that-is-long-enough"
DEMO_PROVISION_TEST_PASSWORDS={
    "admin":"admin-demo-test-password-long",
    "alpha":"alpha-demo-test-password-long",
    "beta":"beta-demo-test-password-long",
}

def configure_demo_provisioning(monkeypatch,passwords=None,token=DEMO_PROVISION_TEST_TOKEN):
    from pydantic import SecretStr
    from app.config import settings
    values=passwords or DEMO_PROVISION_TEST_PASSWORDS
    monkeypatch.setattr(settings,"app_env","production")
    monkeypatch.setattr(settings,"demo_seed",False)
    monkeypatch.setattr(settings,"demo_provisioning_token",SecretStr(token) if token else None)
    monkeypatch.setattr(settings,"demo_admin_email","admin.demo@example.com")
    monkeypatch.setattr(settings,"demo_admin_password",SecretStr(values["admin"]) if values.get("admin") else None)
    monkeypatch.setattr(settings,"demo_alpha_email","alpha.demo@example.com")
    monkeypatch.setattr(settings,"demo_alpha_password",SecretStr(values["alpha"]) if values.get("alpha") else None)
    monkeypatch.setattr(settings,"demo_beta_email","beta.demo@example.com")
    monkeypatch.setattr(settings,"demo_beta_password",SecretStr(values["beta"]) if values.get("beta") else None)

def call_demo_provisioning(client,token=DEMO_PROVISION_TEST_TOKEN):
    headers={"X-Demo-Provisioning-Token":token} if token else {}
    return client.post("/api/v1/internal/demo-provisioning",headers=headers)

def request_body(recipient="EXCHANGE-BETA",amount=1):
    return {"receiving_vasp_identifier":recipient,"asset":"BTC","network":"BITCOIN","amount":amount,"wallet_address":"bc1qexamplewalletaddress000000000000","transaction_reference":"tx-ref-001","originator":NATURAL,"beneficiary":LEGAL}

def test_health_openapi_and_auth_failures(client):
    assert client.get("/health").json()["database"]=="connected"
    openapi=client.get("/openapi.json")
    assert openapi.status_code==200
    assert "/api/v1/internal/demo-provisioning" not in openapi.json()["paths"]
    assert "/api/v1/compliance/inbox" in openapi.json()["paths"]
    assert "/api/v1/analytics" in openapi.json()["paths"]
    assert client.get("/api/v1/auth/me").status_code==401
    bad=client.post("/api/v1/auth/login",json={"email":"nobody@example.com","password":"wrong-password"})
    assert bad.status_code==401
    assert client.post("/api/v1/auth/register",json={"email":"x@example.com","mobile_number":"+14155552671","password":"a-very-secure-demo-password","vasp_identifier":"EXCHANGE-ALPHA"}).status_code==400
    preflight=client.options("/api/v1/compliance/requests",headers={"Origin":"http://localhost:5173","Access-Control-Request-Method":"GET"})
    cross_origin=client.get("/health",headers={"Origin":"http://localhost:5173"})
    assert preflight.status_code==200
    assert "x-total-count" in cross_origin.headers.get("access-control-expose-headers","").lower()

def test_provisioned_admin_alpha_beta_logins_roles_memberships_and_receiver_list(client,monkeypatch):
    configure_demo_provisioning(monkeypatch)
    with SessionLocal() as db:
        db.query(m.VASP).delete(synchronize_session=False)
        db.commit()

    provisioned=call_demo_provisioning(client)
    assert provisioned.status_code==200,provisioned.text
    assert provisioned.json()=={
        "status":"completed",
        "accounts":{"admin":"created","alpha":"created","beta":"created"},
        "vasps":{"ALPHA-DEMO-001":"created","BETA-DEMO-001":"created"},
        "configured_credential_matches":{"admin":True,"alpha":True,"beta":True},
    }
    assert "password" not in provisioned.text.lower() and "password_hash" not in provisioned.text.lower()

    tokens={}
    for key,email in (
        ("admin","admin.demo@example.com"),
        ("alpha","alpha.demo@example.com"),
        ("beta","beta.demo@example.com"),
    ):
        login=client.post("/api/v1/auth/login",json={"email":email,"password":DEMO_PROVISION_TEST_PASSWORDS[key]})
        assert login.status_code==200,login.text
        tokens[key]={"Authorization":f"Bearer {login.json()['access_token']}"}
        profile=client.get("/api/v1/auth/me",headers=tokens[key])
        assert profile.status_code==200
        assert profile.json()["role"]==("ADMIN" if key=="admin" else "VASP")

    alpha=client.get("/api/v1/auth/me",headers=tokens["alpha"]).json()
    beta=client.get("/api/v1/auth/me",headers=tokens["beta"]).json()
    assert alpha["vasp_identifier"]=="ALPHA-DEMO-001"
    assert beta["vasp_identifier"]=="BETA-DEMO-001"
    assert client.get("/api/v1/users",headers=tokens["admin"]).status_code==200
    assert client.get("/api/v1/users",headers=tokens["alpha"]).status_code==403

    directory=client.get("/api/v1/vasps",params={"status":"ACTIVE"},headers=tokens["alpha"])
    assert directory.status_code==200
    assert {vasp["identifier"] for vasp in directory.json()}=={"ALPHA-DEMO-001","BETA-DEMO-001"}
    assert {vasp["status"] for vasp in directory.json()}=={"ACTIVE"}
    assert {vasp["jurisdiction"] for vasp in directory.json()}=={"US","GB"}


def test_provisioned_alpha_beta_accounts_complete_real_exchange_workflow(client,monkeypatch):
    configure_demo_provisioning(monkeypatch)
    provision=call_demo_provisioning(client)
    assert provision.status_code==200,provision.text
    tokens={}
    for key,email in (("admin","admin.demo@example.com"),("alpha","alpha.demo@example.com"),("beta","beta.demo@example.com")):
        login=client.post("/api/v1/auth/login",json={"email":email,"password":DEMO_PROVISION_TEST_PASSWORDS[key]})
        assert login.status_code==200,login.text
        tokens[key]={"Authorization":f"Bearer {login.json()['access_token']}"}

    alpha_profile=client.get("/api/v1/auth/me",headers=tokens["alpha"]).json()
    beta_profile=client.get("/api/v1/auth/me",headers=tokens["beta"]).json()
    assert (alpha_profile["vasp_identifier"],beta_profile["vasp_identifier"])==("ALPHA-DEMO-001","BETA-DEMO-001")
    directory=client.get("/api/v1/vasps",params={"status":"ACTIVE"},headers=tokens["alpha"])
    assert directory.status_code==200
    assert {"ALPHA-DEMO-001","BETA-DEMO-001"}.issubset({row["identifier"] for row in directory.json()})

    request=client.post("/api/v1/compliance/requests",json=request_body("BETA-DEMO-001"),headers=tokens["alpha"])
    assert request.status_code==201,request.text
    request_id=request.json()["request_id"]
    inbox=client.get("/api/v1/compliance/inbox",headers=tokens["beta"])
    assert inbox.status_code==200 and [row["request_id"] for row in inbox.json()]==[request_id]
    assert client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=tokens["alpha"]).status_code==403
    assert client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"ACKNOWLEDGED"},headers=tokens["alpha"]).status_code==403
    payload=client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=tokens["beta"])
    assert payload.status_code==200
    acknowledged=client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"ACKNOWLEDGED"},headers=tokens["beta"])
    assert acknowledged.status_code==200 and acknowledged.json()["status"]=="ACKNOWLEDGED"
    alpha_detail=client.get(f"/api/v1/compliance/requests/{request_id}",headers=tokens["alpha"])
    assert alpha_detail.status_code==200 and alpha_detail.json()["status"]=="ACKNOWLEDGED"
    audit=client.get("/api/v1/audit",params={"search":request_id},headers=tokens["admin"])
    assert audit.status_code==200
    assert any(event.get("resource_id")==request_id for event in audit.json())

def test_demo_provisioning_is_idempotent_and_never_resets_existing_passwords(client,monkeypatch):
    configure_demo_provisioning(monkeypatch)
    first=call_demo_provisioning(client)
    assert first.status_code==200,first.text

    changed={key:value+"-changed" for key,value in DEMO_PROVISION_TEST_PASSWORDS.items()}
    configure_demo_provisioning(monkeypatch,passwords=changed)
    second=call_demo_provisioning(client)
    assert second.status_code==200,second.text
    assert second.json()["accounts"]=={
        "admin":"existing_unchanged",
        "alpha":"existing_unchanged",
        "beta":"existing_unchanged",
    }
    assert second.json()["vasps"]=={
        "ALPHA-DEMO-001":"existing_active",
        "BETA-DEMO-001":"existing_active",
    }
    assert second.json()["configured_credential_matches"]=={"admin":False,"alpha":False,"beta":False}
    for key,email in (
        ("admin","admin.demo@example.com"),
        ("alpha","alpha.demo@example.com"),
        ("beta","beta.demo@example.com"),
    ):
        assert client.post("/api/v1/auth/login",json={"email":email,"password":DEMO_PROVISION_TEST_PASSWORDS[key]}).status_code==200
        assert client.post("/api/v1/auth/login",json={"email":email,"password":changed[key]}).status_code==401


def test_login_finds_legacy_mixed_case_email_without_changing_generic_errors(client):
    from app.security import hash_password
    password="legacy-case-sensitive-password"
    with SessionLocal() as db:
        role=db.query(m.Role).filter_by(name="VASP").one()
        db.add(m.User(email="Alpha.Demo@Example.com",password_hash=hash_password(password),role=role))
        db.commit()

    response=client.post("/api/v1/auth/login",json={"email":"alpha.demo@example.com","password":password})
    assert response.status_code==200
    assert "access_token" in response.json()
    rejected=client.post("/api/v1/auth/login",json={"email":"ALPHA.DEMO@example.com","password":"incorrect-password"})
    assert rejected.status_code==401
    assert rejected.json()["detail"]=="Invalid email or password"


def test_login_rejects_ambiguous_case_variant_accounts(client):
    from app.security import hash_password
    with SessionLocal() as db:
        role=db.query(m.Role).filter_by(name="VASP").one()
        db.add_all([
            m.User(email="alpha.demo@example.com",password_hash=hash_password("first-long-password"),role=role),
            m.User(email="Alpha.Demo@example.com",password_hash=hash_password("second-long-password"),role=role),
        ])
        db.commit()

    response=client.post("/api/v1/auth/login",json={"email":"alpha.demo@example.com","password":"first-long-password"})
    assert response.status_code==401
    assert response.json()["detail"]=="Invalid email or password"


def test_auth_and_provisioning_diagnostics_never_log_credentials_or_identity(client,monkeypatch,caplog):
    import logging
    caplog.set_level(logging.INFO,logger="northstar.operational")
    configure_demo_provisioning(monkeypatch)
    assert call_demo_provisioning(client).status_code==200
    email="alpha.demo@example.com"
    password=DEMO_PROVISION_TEST_PASSWORDS["alpha"]
    assert client.post("/api/v1/auth/login",json={"email":email,"password":password}).status_code==200
    assert client.post("/api/v1/auth/login",json={"email":email,"password":"invalid-alpha-password"}).status_code==401

    assert '"event":"auth_login"' in caplog.text
    assert '"event":"demo_account_provisioning"' in caplog.text
    assert '"password_verified":true' in caplog.text
    assert '"password_verified":false' in caplog.text
    assert '"configured_password_matches":true' in caplog.text
    for secret_or_identifier in (email,password,DEMO_PROVISION_TEST_TOKEN,"password_hash","access_token"):
        assert secret_or_identifier not in caplog.text

def test_demo_logins_reject_wrong_password_and_inactive_accounts(client,monkeypatch):
    configure_demo_provisioning(monkeypatch)
    assert call_demo_provisioning(client).status_code==200
    email="alpha.demo@example.com"
    assert client.post("/api/v1/auth/login",json={"email":email,"password":"incorrect-demo-password"}).status_code==401
    with SessionLocal() as db:
        account=db.query(m.User).filter_by(email=email).one()
        account.is_active=False
        db.commit()
    assert client.post("/api/v1/auth/login",json={"email":email,"password":DEMO_PROVISION_TEST_PASSWORDS["alpha"]}).status_code==401

def test_demo_provisioning_requires_operator_token_and_configuration(client,monkeypatch):
    configure_demo_provisioning(monkeypatch)
    assert call_demo_provisioning(client,"wrong-token").status_code==401
    with SessionLocal() as db:
        assert db.query(m.User).filter(m.User.email.like("%.demo@example.com")).count()==0
    configure_demo_provisioning(monkeypatch,passwords={"admin":"admin-demo-test-password-long","alpha":"alpha-demo-test-password-long"})
    assert call_demo_provisioning(client).status_code==503
    with SessionLocal() as db:
        assert db.query(m.User).filter(m.User.email.like("%.demo@example.com")).count()==0
    configure_demo_provisioning(monkeypatch,token=None)
    assert call_demo_provisioning(client).status_code==404

def test_demo_provisioning_conflict_preserves_existing_account_and_rolls_back(client,monkeypatch):
    from app.security import hash_password, verify_password
    configure_demo_provisioning(monkeypatch)
    original_password="preexisting-account-password"
    with SessionLocal() as db:
        role=db.query(m.Role).filter_by(name="ADMIN").one()
        db.add(m.User(email="alpha.demo@example.com",password_hash=hash_password(original_password),role=role))
        db.commit()

    response=call_demo_provisioning(client)
    assert response.status_code==409
    with SessionLocal() as db:
        existing=db.query(m.User).filter_by(email="alpha.demo@example.com").one()
        assert existing.role.name=="ADMIN"
        assert verify_password(original_password,existing.password_hash)
        assert db.query(m.User).filter_by(email="admin.demo@example.com").count()==0
        assert db.query(m.User).filter_by(email="beta.demo@example.com").count()==0


def test_demo_provisioning_refuses_to_rewrite_conflicting_vasp_directory_record(client,monkeypatch):
    configure_demo_provisioning(monkeypatch)
    with SessionLocal() as db:
        db.add(m.VASP(identifier="BETA-DEMO-001",name="Exchange Beta",jurisdiction="US",status="ACTIVE"))
        db.commit()

    response=call_demo_provisioning(client)
    assert response.status_code==409
    with SessionLocal() as db:
        existing=db.query(m.VASP).filter_by(identifier="BETA-DEMO-001").one()
        assert (existing.name,existing.jurisdiction,existing.status)==("Exchange Beta","US","ACTIVE")
        assert db.query(m.VASP).filter_by(identifier="ALPHA-DEMO-001").count()==0
        assert db.query(m.User).filter(m.User.email.like("%.demo@example.com")).count()==0

@pytest.mark.parametrize("conflict",["inactive","membership"])
def test_demo_provisioning_does_not_reactivate_or_reassign_existing_vasp_user(client,monkeypatch,conflict):
    from app.security import hash_password, verify_password
    configure_demo_provisioning(monkeypatch)
    original_password="preexisting-alpha-password"
    with SessionLocal() as db:
        role=db.query(m.Role).filter_by(name="VASP").one()
        alpha=db.query(m.VASP).filter_by(identifier="EXCHANGE-ALPHA").one()
        beta=db.query(m.VASP).filter_by(identifier="EXCHANGE-BETA").one()
        user=m.User(
            email="alpha.demo@example.com",
            password_hash=hash_password(original_password),
            role=role,
            vasp_id=beta.id if conflict=="membership" else alpha.id,
            is_active=conflict!="inactive",
        )
        db.add(user)
        db.commit()
        original_vasp_id=user.vasp_id

    assert call_demo_provisioning(client).status_code==409
    with SessionLocal() as db:
        existing=db.query(m.User).filter_by(email="alpha.demo@example.com").one()
        assert existing.is_active==(conflict!="inactive")
        assert existing.vasp_id==original_vasp_id
        assert verify_password(original_password,existing.password_hash)
        assert db.query(m.User).filter_by(email="admin.demo@example.com").count()==0
        assert db.query(m.User).filter_by(email="beta.demo@example.com").count()==0

def test_vercel_origin_login_json_preflight_is_allowed(client):
    preflight=client.options("/api/v1/auth/login",headers={
        "Origin":VERCEL_PRODUCTION_ORIGIN,
        "Access-Control-Request-Method":"POST",
        "Access-Control-Request-Headers":"content-type",
    })
    assert preflight.status_code==200
    assert preflight.headers["access-control-allow-origin"]==VERCEL_PRODUCTION_ORIGIN
    assert preflight.headers["access-control-allow-credentials"]=="true"
    assert "POST" in preflight.headers["access-control-allow-methods"]
    assert "content-type" in preflight.headers["access-control-allow-headers"].lower()


def test_current_vercel_origin_login_preflight_is_allowed(client):
    preflight=client.options("/api/v1/auth/login",headers={
        "Origin":VERCEL_CURRENT_ORIGIN,
        "Access-Control-Request-Method":"POST",
        "Access-Control-Request-Headers":"content-type",
    })
    assert preflight.status_code==200
    assert preflight.headers["access-control-allow-origin"]==VERCEL_CURRENT_ORIGIN
    assert preflight.headers["access-control-allow-credentials"]=="true"

def test_registration_requires_and_persists_normalized_mobile_number(client):
    base={"email":"phone-user@example.com","password":"a-very-secure-demo-password"}
    assert client.post("/api/v1/auth/register",json=base).status_code==422

    for invalid in ("4155552671", "+123", "+0123456789", "+1-415-555-2671 ext 2"):
        response=client.post("/api/v1/auth/register",json={**base,"mobile_number":invalid})
        assert response.status_code==422
        assert invalid not in response.text

    created=client.post("/api/v1/auth/register",json={**base,"mobile_number":" +1 (415) 555-2671 "})
    assert created.status_code==201,created.text
    assert "mobile_number" not in created.json()
    assert "password" not in created.json() and "password_hash" not in created.json()

    token=client.post("/api/v1/auth/login",json=base).json()["access_token"]
    profile=client.get("/api/v1/auth/me",headers={"Authorization":f"Bearer {token}"})
    assert profile.status_code==200
    assert profile.json()["mobile_number"]=="+14155552671"
    with SessionLocal() as db:
        account=db.query(m.User).filter_by(email=base["email"]).one()
        assert account.mobile_number=="+14155552671"

    admin_headers=create_admin(client)
    directory=client.get("/api/v1/users",headers=admin_headers)
    assert directory.status_code==200
    assert next(row for row in directory.json() if row["id"]==created.json()["id"])["mobile_number"]=="+14155552671"

def test_admin_account_creation_accepts_optional_normalized_mobile_number(client):
    admin_headers=create_admin(client)
    created=client.post("/api/v1/users",headers=admin_headers,json={
        "email":"admin-created@example.com",
        "password":"long-enough-password",
        "mobile_number":"+44 (20) 7946-0958",
    })
    assert created.status_code==201,created.text
    assert created.json()["mobile_number"]=="+442079460958"

    legacy_contract=client.post("/api/v1/users",headers=admin_headers,json={
        "email":"admin-created-legacy@example.com",
        "password":"long-enough-password",
    })
    assert legacy_contract.status_code==201,legacy_contract.text
    assert legacy_contract.json()["mobile_number"] is None

def test_alembic_upgrade_head_adds_nullable_mobile_number_on_sqlite():
    from alembic import command
    from alembic.config import Config
    from sqlalchemy import create_engine, inspect, text
    from sqlalchemy.pool import StaticPool

    config=Config(str(Path(__file__).parents[1]/"alembic.ini"))
    migration_engine=create_engine("sqlite://",connect_args={"check_same_thread":False},poolclass=StaticPool)
    try:
        with migration_engine.connect() as connection:
            config.attributes["connection"]=connection
            command.upgrade(config,"head")
            columns={column["name"]:column for column in inspect(connection).get_columns("users")}
            assert "mobile_number" in columns and columns["mobile_number"]["nullable"] is True
            assert connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()=="0008_user_mobile_number"
            command.upgrade(config,"head")
            assert connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()=="0008_user_mobile_number"
    finally:
        migration_engine.dispose()

def test_production_settings_normalize_render_postgres_and_require_explicit_https_cors():
    from app.config import Settings
    from pydantic import ValidationError

    key=Fernet.generate_key().decode()
    common={
        "app_env":"production",
        "jwt_secret":"production-test-secret-that-is-long-enough",
        "encryption_key":key,
        "cors_origins":"https://northstar-demo.vercel.app/,https://northstar.example",
        "demo_seed":False,
    }
    settings=Settings(database_url="postgres://demo:pw@db.example/northstar?sslmode=require",**common)
    assert settings.database_url=="postgresql+psycopg://demo:pw@db.example/northstar?sslmode=require"
    assert settings.cors_origins==f"https://northstar-demo.vercel.app,https://northstar.example,{VERCEL_PRODUCTION_ORIGIN},{VERCEL_CURRENT_ORIGIN}"
    assert Settings(database_url="postgresql://demo:pw@db.example/northstar",**common).database_url.startswith("postgresql+psycopg://")

    with pytest.raises(ValidationError,match="requires a PostgreSQL"):
        Settings(database_url="sqlite:///./travelrule.db",**common)
    with pytest.raises(ValidationError,match="exact HTTPS"):
        Settings(database_url="postgres://demo:pw@db.example/northstar",**{**common,"cors_origins":"*"})
    with pytest.raises(ValidationError,match="CORS_ORIGINS"):
        Settings(database_url="postgres://demo:pw@db.example/northstar",**{**common,"cors_origins":"http://localhost:5173"})
    with pytest.raises(ValidationError,match="DEMO_SEED"):
        Settings(database_url="postgres://demo:pw@db.example/northstar",**{**common,"demo_seed":True})

def test_postgresql_alembic_lock_is_transaction_scoped_and_sqlite_skips_it():
    from app.migration_support import acquire_migration_lock

    class Connection:
        def __init__(self,dialect_name):
            self.dialect=type("Dialect",(),{"name":dialect_name})()
            self.calls=[]
        def execute(self,statement,parameters):
            self.calls.append((str(statement),parameters))

    postgres=Connection("postgresql")
    acquire_migration_lock(postgres)
    assert len(postgres.calls)==1
    statement,parameters=postgres.calls[0]
    assert "pg_advisory_xact_lock" in statement
    assert parameters=={"namespace":0x4E535452,"lock_id":1}

    sqlite=Connection("sqlite")
    acquire_migration_lock(sqlite)
    assert sqlite.calls==[]

def test_isolated_demo_seed_creates_real_scoped_workflows_and_validation_is_not_persisted(client):
    from app.scripts.seed_demo import seed_demo

    admin_email="northstar-demo-admin@example.com"
    admin_password="demo-only-admin-password-91"
    alpha_email="northstar-alpha@example.com"
    alpha_password="demo-only-alpha-password-91"
    beta_email="northstar-beta@example.com"
    beta_password="demo-only-beta-password-91"
    create_admin(client,admin_email,admin_password)

    outcomes=seed_demo(client,admin_email,admin_password,alpha_email,alpha_password,beta_email,beta_password)
    assert {key:value.get("status") for key,value in outcomes.items() if key!="validation_failure"}=={
        "awaiting_ack":"TRANSMITTED",
        "normal":"ACKNOWLEDGED",
        "review-required":"REVIEW_REQUIRED",
        "rejected":"REJECTED",
        "completed":"COMPLETED",
    }
    assert outcomes["validation_failure"]=={"http_status":422,"persisted":False}

    alpha=client.post("/api/v1/auth/login",json={"email":alpha_email,"password":alpha_password}).json()
    beta=client.post("/api/v1/auth/login",json={"email":beta_email,"password":beta_password}).json()
    alpha_headers={"Authorization":f"Bearer {alpha['access_token']}"}
    beta_headers={"Authorization":f"Bearer {beta['access_token']}"}
    pending_id=outcomes["awaiting_ack"]["request_id"]

    alpha_rows=client.get("/api/v1/compliance/requests",headers=alpha_headers)
    beta_inbox=client.get("/api/v1/compliance/inbox",headers=beta_headers)
    assert alpha_rows.status_code==200 and len(alpha_rows.json())==5
    assert beta_inbox.status_code==200 and {row["request_id"] for row in beta_inbox.json()}=={
        outcomes["awaiting_ack"]["request_id"], outcomes["review-required"]["request_id"]
    }
    assert client.get(f"/api/v1/compliance/requests/{pending_id}/payload",headers=alpha_headers).status_code==403
    assert client.get(f"/api/v1/compliance/requests/{pending_id}/payload",headers=beta_headers).status_code==200
    assert client.post(f"/api/v1/compliance/requests/{pending_id}/decision",json={"status":"ACKNOWLEDGED"},headers=alpha_headers).status_code==403

    repeated=seed_demo(client,admin_email,admin_password,alpha_email,alpha_password,beta_email,beta_password)
    assert repeated==outcomes
    with SessionLocal() as db:
        assert db.query(m.ComplianceRequest).count()==5
        # One read occurs during setup and one in this test; the repeated seed adds none.
        assert db.query(m.AuditLog).filter_by(resource_id=pending_id,action="IDENTITY_PAYLOAD_ACCESSED").count()==2

    ack=client.post(f"/api/v1/compliance/requests/{pending_id}/decision",json={"status":"ACKNOWLEDGED"},headers=beta_headers)
    assert ack.status_code==200 and ack.json()["status"]=="ACKNOWLEDGED"
    propagated=client.get(f"/api/v1/compliance/requests/{pending_id}",headers=alpha_headers)
    assert propagated.status_code==200 and propagated.json()["status"]=="ACKNOWLEDGED"
    with SessionLocal() as db:
        statuses=[row.to_status for row in db.query(m.StatusHistory).filter_by(request_id=pending_id).order_by(m.StatusHistory.id)]
        assert statuses==["INITIATED","VALIDATING","TRANSMITTED","ACKNOWLEDGED"]

def test_expired_malformed_and_wrong_signature_jwts_are_rejected(client):
    from datetime import timedelta
    from jose import jwt
    from app.config import settings
    user_id,_=register_user(client,"token-check@example.com")
    expired=jwt.encode({"sub":str(user_id),"exp":datetime.now(timezone.utc)-timedelta(days=1)},settings.jwt_secret,algorithm="HS256")
    wrong_signature=jwt.encode({"sub":str(user_id),"exp":datetime.now(timezone.utc)+timedelta(minutes=5)},"different-test-secret",algorithm="HS256")
    assert client.get("/api/v1/auth/me",headers={"Authorization":f"Bearer {expired}"}).status_code==401
    assert client.get("/api/v1/auth/me",headers={"Authorization":"Bearer not-a-jwt"}).status_code==401
    assert client.get("/api/v1/auth/me",headers={"Authorization":f"Bearer {wrong_signature}"}).status_code==401

def test_membership_assignment_is_admin_only(client):
    user_id,_=register_user(client,"alpha@example.com")
    assert client.patch(f"/api/v1/users/{user_id}/vasp",params={"identifier":"EXCHANGE-ALPHA"}).status_code==401
    with SessionLocal() as db:
        role=db.query(m.Role).filter_by(name="ADMIN").one()
        admin=m.User(email="admin@example.com",password_hash="not-used",role=role); db.add(admin); db.commit(); admin_id=admin.id
    with SessionLocal() as db: db.get(m.User,admin_id).password_hash=__import__("app.security",fromlist=["hash_password"]).hash_password("admin-password-long"); db.commit()
    token=client.post("/api/v1/auth/login",json={"email":"admin@example.com","password":"admin-password-long"}).json()["access_token"]
    response=client.patch(f"/api/v1/users/{user_id}/vasp",params={"identifier":"EXCHANGE-ALPHA"},headers={"Authorization":f"Bearer {token}"})
    assert response.status_code==200

def test_vasp_registration_requires_admin_activation_before_membership(client):
    _,headers=register_user(client,"operator@example.com")
    created=client.post("/api/v1/vasps",json={"identifier":" new-vasp ","name":" New Participant ","jurisdiction":"us"},headers=headers)
    assert created.status_code==201
    assert created.json()["identifier"]=="NEW-VASP" and created.json()["name"]=="New Participant" and created.json()["status"]=="PENDING"
    admin_headers=create_admin(client)
    member_id,_=register_user(client,"member@example.com")
    pending_assign=client.patch(f"/api/v1/users/{member_id}/vasp",params={"identifier":"NEW-VASP"},headers=admin_headers)
    assert pending_assign.status_code==422
    approved=client.patch("/api/v1/vasps/NEW-VASP/status",params={"status":"ACTIVE"},headers=admin_headers)
    assert approved.status_code==200 and approved.json()["status"]=="ACTIVE"
    assigned=client.patch(f"/api/v1/users/{member_id}/vasp",params={"identifier":"NEW-VASP"},headers=admin_headers)
    assert assigned.status_code==200
    assert client.post("/api/v1/vasps",json={"identifier":"NEW-VASP","name":"Duplicate","jurisdiction":"US"},headers=headers).status_code==409
    assert client.get("/api/v1/audit",headers=headers).status_code==403
    audit=client.get("/api/v1/audit",headers=admin_headers)
    assert audit.status_code==200 and any(event["action"]=="VASP_REGISTERED" for event in audit.json())

def test_exchange_encrypts_payload_and_scopes_access(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    _,outsider=register_user(client,"outsider@example.com")
    # Cross-VASP request visibility is expected for the sender and intended receiver.
    result=client.post("/api/v1/compliance/requests",json=request_body(),headers={**alpha,"Idempotency-Key":"exchange-001"})
    assert result.status_code==201,result.text
    response=result.json(); request_id=response["request_id"]
    assert response["status"]=="TRANSMITTED" and response["acknowledged"] is False
    assert response["delivered"] is True
    assert response["blockchain_transaction_approved"] is False
    beta_detail=client.get(f"/api/v1/compliance/requests/{request_id}",headers=beta)
    assert beta_detail.status_code==200 and beta_detail.json()["is_receiver"] is True
    assert beta_detail.json()["created_at"].endswith("+00:00")
    assert all(item["at"].endswith("+00:00") for item in beta_detail.json()["history"])
    assert beta_detail.json()["sending_vasp"]["identifier"]=="EXCHANGE-ALPHA"
    assert beta_detail.json()["receiving_vasp"]["identifier"]=="EXCHANGE-BETA"
    assert client.get(f"/api/v1/compliance/requests/{request_id}",headers=outsider).status_code==403
    assert client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=alpha).status_code==403
    assert client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=outsider).status_code==403
    payload=client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=beta)
    assert payload.status_code==200
    assert payload.json()["originator"]==NATURAL
    assert payload.json()["beneficiary"]==LEGAL
    assert payload.json()["wallet_address"]==request_body()["wallet_address"]
    assert payload.json()["network"]=="BITCOIN"
    assert payload.json()["standardization"]["version"]=="IVMS101-SUBSET-1"
    assert client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"ACKNOWLEDGED"},headers=alpha).status_code==403
    acknowledged=client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"ACKNOWLEDGED"},headers=beta)
    assert acknowledged.status_code==200 and acknowledged.json()["status"]=="ACKNOWLEDGED"
    replay_decision=client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"ACKNOWLEDGED"},headers=beta)
    assert replay_decision.status_code==200 and replay_decision.json()["idempotent_replay"] is True
    replay=client.post("/api/v1/compliance/requests",json=request_body(),headers={**alpha,"Idempotency-Key":"exchange-001"})
    assert replay.status_code==200 and replay.json()["idempotent_replay"]
    cross_vasp=client.post("/api/v1/compliance/requests",json=request_body("EXCHANGE-ALPHA"),headers={**beta,"Idempotency-Key":"exchange-001"})
    assert cross_vasp.status_code==409
    mismatch=client.post("/api/v1/compliance/requests",json=request_body(amount=2),headers={**alpha,"Idempotency-Key":"exchange-001"})
    assert mismatch.status_code==409
    with SessionLocal() as db:
        request=db.query(m.ComplianceRequest).filter_by(request_id=request_id).one()
        from decimal import Decimal
        assert request.amount==request.legacy_amount==Decimal("1")
        assert "bc1qexamplewalletaddress" not in request.wallet_address
        assert decrypt(request.wallet_address)["wallet_address"]==request_body()["wallet_address"]
        identities=db.query(m.Identity).all()
        assert len(identities)==2
        assert all("Jane" not in row.data["encrypted"] for row in identities)
        assert decrypt(identities[0].data["encrypted"]) or decrypt(identities[1].data["encrypted"])
        msg=db.query(m.ExchangeMessage).filter_by(request_id=request_id).one()
        envelope=decrypt(msg.payload["encrypted_envelope"])
        assert envelope["wallet_address"]==request_body()["wallet_address"]
        canonical=json.dumps(envelope,sort_keys=True,separators=(",",":")).encode()
        assert hashlib.sha256(canonical).hexdigest()==msg.integrity_hash
        assert verify_payload(canonical,msg.signature)
        assert not verify_payload(canonical+b"tampered",msg.signature)
        assert db.query(m.AuditLog).filter_by(resource_id=request_id,action="COMPLIANCE_REQUEST_CREATED").count()==1
        assert db.query(m.AuditLog).filter_by(resource_id=request_id,action="IDENTITY_PAYLOAD_ACCESSED",actor_id=beta_id).count()==1
        assert [x.to_status for x in db.query(m.StatusHistory).filter_by(request_id=request_id).order_by(m.StatusHistory.id)]==["INITIATED","VALIDATING","TRANSMITTED","ACKNOWLEDGED"]
        message=db.query(m.ExchangeMessage).filter_by(request_id=request_id).one()
        assert message.acknowledged_at is not None
    alpha_rows=client.get("/api/v1/compliance/requests",params={"direction":"SENT","search":"tx-ref-001","status":"ACKNOWLEDGED"},headers=alpha)
    assert alpha_rows.status_code==200 and alpha_rows.headers["X-Total-Count"]=="1"
    assert alpha_rows.json()[0]["direction"]=="SENT"
    route_search=client.get("/api/v1/compliance/requests",params={"search":"Exchange Beta"},headers=alpha)
    assert route_search.status_code==200 and len(route_search.json())==1
    beta_rows=client.get("/api/v1/compliance/inbox",headers=beta)
    assert beta_rows.status_code==200 and beta_rows.json()==[]
    assert client.get("/api/v1/compliance/inbox",headers=outsider).status_code==403
    analytics=client.get("/api/v1/analytics",headers=alpha).json()
    assert analytics["total_requests"]==1
    assert any(item["action"]=="COMPLIANCE_REQUEST_CREATED" for item in analytics["recent_activities"])

def test_ivms_validation_and_request_negative_paths(client):
    uid,headers=register_user(client,"alpha@example.com"); attach_user(uid,"EXCHANGE-ALPHA")
    assert client.post("/api/v1/compliance/requests",json=request_body(),headers={}).status_code==401
    bad=request_body(); bad["originator"]={"naturalPerson":{"name":{"nameIdentifier":[{"primaryIdentifier":"Name","nameIdentifierType":"ALIA"}]}}}
    assert client.post("/api/v1/compliance/requests",json=bad,headers=headers).status_code==422
    bad=request_body(); bad["originator"]={"naturalPerson":{"name":{"nameIdentifier":[{"primaryIdentifier":"sensitive-test-name","nameIdentifierType":"LEGL"}]},"unsupportedSensitiveField":"do-not-echo"}}
    invalid=client.post("/api/v1/compliance/requests",json=bad,headers=headers)
    assert invalid.status_code==422 and "sensitive-test-name" not in invalid.text and "do-not-echo" not in invalid.text
    bad=request_body(); bad["amount"]="0.00000000001"
    assert client.post("/api/v1/compliance/requests",json=bad,headers=headers).status_code==422
    bad=request_body(); bad["amount"]="100000000000000"
    assert client.post("/api/v1/compliance/requests",json=bad,headers=headers).status_code==422
    bad=request_body(); bad["originator"]={"naturalPerson":{"name":{"nameIdentifier":[{"primaryIdentifier":"Name","nameIdentifierType":"LEGL"}]},"dateAndPlaceOfBirth":{"dateOfBirth":"2999-01-01"}}}
    assert client.post("/api/v1/compliance/requests",json=bad,headers=headers).status_code==422
    assert client.post("/api/v1/compliance/requests",json=request_body(recipient="UNKNOWN"),headers=headers).status_code==422
    assert client.post("/api/v1/compliance/requests",json=request_body(recipient="EXCHANGE-ALPHA"),headers=headers).status_code==422

def test_transaction_reference_is_unique_per_sending_vasp(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    first=client.post("/api/v1/compliance/requests",json=request_body(),headers=alpha)
    assert first.status_code==201,first.text
    duplicate=client.post("/api/v1/compliance/requests",json=request_body(),headers={**alpha,"Idempotency-Key":"new-key-for-duplicate"})
    assert duplicate.status_code==409
    assert "transaction reference" in duplicate.json()["detail"].lower()
    same_reference_other_sender=client.post("/api/v1/compliance/requests",json=request_body(recipient="EXCHANGE-ALPHA"),headers=beta)
    assert same_reference_other_sender.status_code==201,same_reference_other_sender.text

def test_decimal_amount_precision_is_preserved_in_request_and_receiver_payload(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    body=request_body(); body["amount"]="12345678901234.1234567890"
    created=client.post("/api/v1/compliance/requests",json=body,headers=alpha)
    assert created.status_code==201,created.text
    request_id=created.json()["request_id"]
    detail=client.get(f"/api/v1/compliance/requests/{request_id}",headers=alpha)
    assert detail.status_code==200 and detail.json()["amount"]=="12345678901234.1234567890"
    payload=client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=beta)
    assert payload.status_code==200 and payload.json()["amount"]=="12345678901234.1234567890"

def test_manual_review_rejection_and_terminal_statuses(client):
    uid,headers=register_user(client,"alpha@example.com"); attach_user(uid,"EXCHANGE-ALPHA")
    result=client.post("/api/v1/compliance/requests",json=request_body(amount=10000),headers=headers).json()
    assert result["status"]=="REVIEW_REQUIRED"
    assert result["risk_indicators"]==["HIGH_VALUE_REVIEW"]
    analytics=client.get("/api/v1/analytics",headers=headers).json()
    assert analytics["pending"]==1 and analytics["review_required"]==1
    assert analytics["finding_statistics"]=={"LOW":0,"MEDIUM":0,"HIGH":1,"CRITICAL":0}
    assert analytics["risk_statistics"]=={"LOW":0,"MEDIUM":0,"HIGH":1,"CRITICAL":0}
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    beta_analytics=client.get("/api/v1/analytics",headers=beta).json()
    assert beta_analytics["total_requests"]==1
    assert beta_analytics["finding_statistics"]==analytics["finding_statistics"]
    assert beta_analytics["risk_statistics"]==analytics["risk_statistics"]
    admin_headers=create_admin(client)
    system_analytics=client.get("/api/v1/analytics",headers=admin_headers).json()
    assert system_analytics["total_requests"]==1
    assert system_analytics["finding_statistics"]==analytics["finding_statistics"]
    _,unassigned=register_user(client,"outsider@example.com")
    client.post("/api/v1/auth/login",json={"email":"missing@example.com","password":"wrong-password"})
    outsider_analytics=client.get("/api/v1/analytics",headers=unassigned).json()
    assert outsider_analytics["total_requests"]==0
    assert outsider_analytics["finding_statistics"]=={"LOW":0,"MEDIUM":0,"HIGH":0,"CRITICAL":0}
    assert outsider_analytics["risk_statistics"]=={"LOW":0,"MEDIUM":0,"HIGH":0,"CRITICAL":0}
    assert outsider_analytics["recent_activities"]==[]
    request_id=result["request_id"]
    assert client.patch(f"/api/v1/compliance/requests/{request_id}/status",json={"status":"REJECTED"},headers=headers).status_code==403
    assert client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"REJECTED"},headers=beta).status_code==422
    assert client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"REVIEW_REQUIRED","note":"Check sender identity"},headers=beta).status_code==200
    assert client.patch(f"/api/v1/compliance/requests/{request_id}/status",json={"status":"REJECTED"},headers=admin_headers).status_code==422
    rejected=client.patch(f"/api/v1/compliance/requests/{request_id}/status",json={"status":"REJECTED","note":"manual refusal"},headers=admin_headers)
    assert rejected.status_code==200 and rejected.json()["status"]=="REJECTED"
    terminal=client.patch(f"/api/v1/compliance/requests/{request_id}/status",json={"status":"COMPLETED"},headers=admin_headers)
    assert terminal.status_code==409
    with SessionLocal() as db:
        assert db.query(m.AuditLog).filter_by(action="COMPLIANCE_STATUS_CHANGED",resource_id=request_id).count()==1
        assert db.query(m.StatusHistory).filter_by(request_id=request_id,to_status="REJECTED").count()==1
    completed_body=request_body(amount=2); completed_body["transaction_reference"]="tx-ref-completion"
    completed_request=client.post("/api/v1/compliance/requests",json=completed_body,headers=headers).json()["request_id"]
    beta_ack=client.post(f"/api/v1/compliance/requests/{completed_request}/decision",json={"status":"ACKNOWLEDGED"},headers=beta)
    assert beta_ack.status_code==200
    completed=client.patch(f"/api/v1/compliance/requests/{completed_request}/status",json={"status":"COMPLETED"},headers=admin_headers)
    assert completed.status_code==200 and completed.json()["status"]=="COMPLETED"

def test_review_required_exchange_cannot_complete_until_receiver_acknowledges(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    admin=create_admin(client)
    body=request_body(amount=10000)
    created=client.post("/api/v1/compliance/requests",json=body,headers=alpha)
    assert created.status_code==201 and created.json()["status"]=="REVIEW_REQUIRED"
    request_id=created.json()["request_id"]
    premature=client.patch(f"/api/v1/compliance/requests/{request_id}/status",json={"status":"COMPLETED"},headers=admin)
    assert premature.status_code==409
    assert client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"ACKNOWLEDGED"},headers=alpha).status_code==403
    acknowledged=client.post(f"/api/v1/compliance/requests/{request_id}/decision",json={"status":"ACKNOWLEDGED"},headers=beta)
    assert acknowledged.status_code==200 and acknowledged.json()["status"]=="ACKNOWLEDGED"
    completed=client.patch(f"/api/v1/compliance/requests/{request_id}/status",json={"status":"COMPLETED"},headers=admin)
    assert completed.status_code==200 and completed.json()["status"]=="COMPLETED"

def test_administrator_user_management_and_permissions(client):
    user_id,vasp_headers=register_user(client,"member@example.com")
    assert client.get("/api/v1/users",headers=vasp_headers).status_code==403
    admin_headers=create_admin(client)
    directory=client.get("/api/v1/users",headers=admin_headers)
    assert directory.status_code==200
    assert any(item["id"]==user_id for item in directory.json())
    assigned=client.patch(f"/api/v1/users/{user_id}/vasp",params={"identifier":"EXCHANGE-ALPHA"},headers=admin_headers)
    assert assigned.status_code==200
    removed=client.patch(f"/api/v1/users/{user_id}/vasp",headers=admin_headers)
    assert removed.status_code==200 and removed.json()["vasp_identifier"] is None
    role=client.patch(f"/api/v1/users/{user_id}/role",json={"role":"ADMIN"},headers=admin_headers)
    assert role.status_code==200 and role.json()["vasp_id"] is None
    deactivated=client.patch(f"/api/v1/users/{user_id}/active",json={"is_active":False},headers=admin_headers)
    assert deactivated.status_code==200
    login=client.post("/api/v1/auth/login",json={"email":"member@example.com","password":"a-very-secure-demo-password"})
    assert login.status_code==401
    assert client.patch(f"/api/v1/users/{user_id}/active",json={"is_active":True},headers=vasp_headers).status_code==401
    assert client.patch("/api/v1/users/999999/active",json={"is_active":False},headers=admin_headers).status_code==404
    admin_id=client.get("/api/v1/auth/me",headers=admin_headers).json()["id"]
    # The developer's .env may bootstrap an additional admin; make this check
    # deterministic by leaving the signed-in account as the only active admin.
    with SessionLocal() as db:
        for other_admin in db.query(m.User).join(m.Role).filter(m.Role.name=="ADMIN",m.User.id!=admin_id).all():
            other_admin.is_active=False
        db.commit()
    assert client.patch(f"/api/v1/users/{admin_id}/active",json={"is_active":False},headers=admin_headers).status_code==409
    assert client.patch(f"/api/v1/users/{admin_id}/role",json={"role":"VASP"},headers=admin_headers).status_code==409

def test_sender_must_be_active_and_receiving_scope_isolated(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    with SessionLocal() as db:
        db.query(m.VASP).filter_by(identifier="EXCHANGE-ALPHA").one().status="SUSPENDED"
        db.commit()
    blocked=client.post("/api/v1/compliance/requests",json=request_body(),headers=alpha)
    assert blocked.status_code==403
    assert client.get("/api/v1/compliance/requests",headers=alpha).status_code==200
    admin_headers=create_admin(client)
    assert client.patch("/api/v1/vasps/EXCHANGE-ALPHA/status",params={"status":"ACTIVE"},headers=admin_headers).status_code==200
    sent=client.post("/api/v1/compliance/requests",json=request_body(),headers=alpha)
    assert sent.status_code==201
    request_id=sent.json()["request_id"]
    assert client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=alpha).status_code==403
    assert client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=beta).status_code==200

def test_receiver_payload_integrity_failure_is_hidden_and_audited(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    created=client.post("/api/v1/compliance/requests",json=request_body(),headers=alpha)
    assert created.status_code==201
    request_id=created.json()["request_id"]
    with SessionLocal() as db:
        message=db.query(m.ExchangeMessage).filter_by(request_id=request_id).one()
        message.signature="tampered-signature"
        db.commit()
    response=client.get(f"/api/v1/compliance/requests/{request_id}/payload",headers=beta)
    assert response.status_code==409
    assert "Jane" not in response.text and "wallet" not in response.text

def test_sqlite_foreign_keys_are_enabled(client):
    from sqlalchemy import text
    with engine.connect() as connection:
        assert connection.execute(text("PRAGMA foreign_keys")).scalar_one()==1

def test_alembic_replays_all_revisions_on_fresh_sqlite(tmp_path):
    from alembic import command
    from alembic.config import Config
    from sqlalchemy import create_engine, inspect, text
    from pathlib import Path
    database=tmp_path / "migration-replay.db"
    migration_engine=create_engine(f"sqlite:///{database}")
    config=Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    config.set_main_option("script_location",str(Path(__file__).resolve().parents[1] / "migrations"))
    with migration_engine.connect() as connection:
        config.attributes["connection"]=connection
        command.upgrade(config,"0006_sqlite_exact_amounts")
        connection.commit()
        assert connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()=="0006_sqlite_exact_amounts"
        command.upgrade(config,"head")
        connection.commit()
    inspector=inspect(migration_engine)
    table_names=set(inspector.get_table_names())
    assert {"roles","users","vasps","compliance_requests","identity_information","audit_logs"} <= table_names
    version_column=next(column for column in inspector.get_columns("alembic_version") if column["name"]=="version_num")
    assert version_column["type"].length==128
    with migration_engine.connect() as connection:
        assert connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()=="0008_user_mobile_number"
    assert "identity_information" in table_names
    assert "idempotency_digest" in {column["name"] for column in inspector.get_columns("compliance_requests")}
    indexes={index["name"] for index in inspector.get_indexes("compliance_requests")}
    assert "ix_requests_sender_status_created" in indexes
    assert "ix_requests_receiver_status_created" in indexes
    assert "uq_requests_sender_transaction_reference" in indexes
    assert next(item for item in inspect(migration_engine).get_indexes("compliance_requests") if item["name"]=="uq_requests_sender_transaction_reference")["unique"] == 1
    assert "network" in {column["name"] for column in inspector.get_columns("compliance_requests")}
    assert "amount_exact" in {column["name"] for column in inspector.get_columns("compliance_requests")}
    assert "compliance_findings" in inspector.get_table_names()
    constraints={item["name"] for item in inspector.get_check_constraints("compliance_findings")}
    assert "ck_compliance_findings_severity" in constraints
    assert "ck_compliance_findings_resolution_state" in constraints
    migration_engine.dispose()

def test_sqlite_exact_amount_migration_adds_text_without_rebuilding_request_table(tmp_path):
    import importlib.util
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from pathlib import Path
    from sqlalchemy import create_engine, inspect, text
    database=create_engine(f"sqlite:///{tmp_path / 'legacy-amount.db'}")
    migration_path=Path(__file__).resolve().parents[1]/"migrations"/"versions"/"0006_sqlite_exact_amounts.py"
    spec=importlib.util.spec_from_file_location("migration_0006",migration_path)
    migration=importlib.util.module_from_spec(spec); spec.loader.exec_module(migration)
    with database.begin() as connection:
        connection.execute(text("CREATE TABLE compliance_requests (id INTEGER PRIMARY KEY, amount NUMERIC(24, 10) NULL)"))
        connection.execute(text("INSERT INTO compliance_requests (id, amount) VALUES (1, 1234.5), (2, 0), (3, NULL)"))
        context=MigrationContext.configure(connection)
        with Operations.context(context): migration.upgrade()
        columns={item["name"]:item for item in inspect(connection).get_columns("compliance_requests")}
        assert "amount" in columns and "amount_exact" in columns
        copied=connection.execute(text("SELECT amount_exact, typeof(amount_exact) FROM compliance_requests WHERE id=1")).one()
        assert copied==("1234.5","text")
        assert connection.execute(text("SELECT amount_exact FROM compliance_requests WHERE id=2")).scalar_one()=="0"
        assert connection.execute(text("SELECT amount_exact FROM compliance_requests WHERE id=3")).scalar_one()=="0"

        # Simulate a partially-present column, existing precise data, an exact
        # zero, a NULL target, and a row still carrying the column default.
        connection.execute(text("UPDATE compliance_requests SET amount=555, amount_exact='12345678901234.1234567890' WHERE id=1"))
        connection.execute(text("UPDATE compliance_requests SET amount=12, amount_exact='0' WHERE id=3"))
        connection.execute(text("INSERT INTO compliance_requests (id, amount) VALUES (4, 88.625)"))
        with Operations.context(context): migration.upgrade()
        preserved=connection.execute(text("SELECT amount_exact FROM compliance_requests WHERE id=1")).scalar_one()
        assert preserved=="12345678901234.1234567890"
        assert connection.execute(text("SELECT amount_exact FROM compliance_requests WHERE id=2")).scalar_one()=="0"
        assert connection.execute(text("SELECT amount_exact FROM compliance_requests WHERE id=3")).scalar_one()=="12"
        assert connection.execute(text("SELECT amount_exact FROM compliance_requests WHERE id=4")).scalar_one()=="88.625"
        with Operations.context(context): migration.upgrade()
        assert connection.execute(text("SELECT amount_exact FROM compliance_requests WHERE id=1")).scalar_one()==preserved
        with pytest.raises(RuntimeError,match="lose precision"):
            with Operations.context(context): migration.downgrade()
        assert connection.execute(text("SELECT amount_exact FROM compliance_requests WHERE id=1")).scalar_one()==preserved
    database.dispose()

def test_postgresql_amount_migration_compiles_as_numeric_to_numeric():
    import importlib.util
    from pathlib import Path
    from sqlalchemy.dialects import postgresql

    migration_path=Path(__file__).resolve().parents[1]/"migrations"/"versions"/"0006_sqlite_exact_amounts.py"
    spec=importlib.util.spec_from_file_location("migration_0006_postgresql",migration_path)
    migration=importlib.util.module_from_spec(spec); spec.loader.exec_module(migration)
    sql=str(migration._amount_backfill_statement("postgresql").compile(
        dialect=postgresql.dialect(),compile_kwargs={"literal_binds":True}
    )).lower()
    compact=sql.replace(" ", "")
    assert "setamount_exact=cast(compliance_requests.amountasnumeric(24,10))" in compact
    assert "astext" not in compact
    assert "amount_exact is null" in sql
    assert "amount is not null" in sql

def test_sqlite_amount_backfill_repairs_partial_nullable_column_without_overwrite(tmp_path):
    import importlib.util
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from pathlib import Path
    from sqlalchemy import create_engine, text

    migration_path=Path(__file__).resolve().parents[1]/"migrations"/"versions"/"0006_sqlite_exact_amounts.py"
    spec=importlib.util.spec_from_file_location("migration_0006_partial",migration_path)
    migration=importlib.util.module_from_spec(spec); spec.loader.exec_module(migration)
    database=create_engine(f"sqlite:///{tmp_path / 'partial-amount.db'}")
    with database.begin() as connection:
        connection.execute(text("CREATE TABLE compliance_requests (id INTEGER PRIMARY KEY, amount NUMERIC(24, 10) NULL, amount_exact VARCHAR(35) NULL)"))
        connection.execute(text("INSERT INTO compliance_requests (id, amount, amount_exact) VALUES (1, 125.125, NULL), (2, 99, '777.25'), (3, 6.5, '0'), (4, 0, '0'), (5, NULL, NULL)"))
        context=MigrationContext.configure(connection)
        with Operations.context(context): migration.upgrade()
        amounts=dict(connection.execute(text("SELECT id, amount_exact FROM compliance_requests")).all())
        assert amounts=={1:"125.125",2:"777.25",3:"6.5",4:"0",5:None}
        with Operations.context(context): migration.upgrade()
        assert dict(connection.execute(text("SELECT id, amount_exact FROM compliance_requests")).all())==amounts
    database.dispose()

def test_transaction_reference_migration_creates_unique_index_and_refuses_ambiguous_data(tmp_path):
    import importlib.util
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from pathlib import Path
    from sqlalchemy import create_engine, inspect, text
    from sqlalchemy.exc import IntegrityError
    migration_path=Path(__file__).resolve().parents[1]/"migrations"/"versions"/"0007_unique_sender_transaction_reference.py"
    spec=importlib.util.spec_from_file_location("migration_0007",migration_path)
    migration=importlib.util.module_from_spec(spec); spec.loader.exec_module(migration)
    database=create_engine(f"sqlite:///{tmp_path / 'unique-reference.db'}")
    with database.begin() as connection:
        connection.execute(text("CREATE TABLE compliance_requests (sending_vasp_id INTEGER NOT NULL, transaction_reference VARCHAR(128) NOT NULL)"))
        context=MigrationContext.configure(connection)
        with Operations.context(context): migration.upgrade()
        unique_index=next(index for index in inspect(connection).get_indexes("compliance_requests") if index["name"]=="uq_requests_sender_transaction_reference")
        assert unique_index["unique"] == 1
        connection.execute(text("INSERT INTO compliance_requests VALUES (1, 'reference-1')"))
        with pytest.raises(IntegrityError):
            connection.execute(text("INSERT INTO compliance_requests VALUES (1, 'reference-1')"))
    database.dispose()

    duplicate_database=create_engine(f"sqlite:///{tmp_path / 'duplicate-reference.db'}")
    with duplicate_database.begin() as connection:
        connection.execute(text("CREATE TABLE compliance_requests (sending_vasp_id INTEGER NOT NULL, transaction_reference VARCHAR(128) NOT NULL)"))
        connection.execute(text("INSERT INTO compliance_requests VALUES (1, 'duplicate'), (1, 'duplicate')"))
        context=MigrationContext.configure(connection)
        with pytest.raises(RuntimeError,match="existing duplicate groups"):
            with Operations.context(context): migration.upgrade()
        assert not any(index["name"]=="uq_requests_sender_transaction_reference" for index in inspect(connection).get_indexes("compliance_requests"))
        assert connection.execute(text("SELECT COUNT(*) FROM compliance_requests")).scalar_one()==2
    duplicate_database.dispose()

def test_admin_user_creation_vasp_edit_and_interoperability_truth(client):
    member_id,member=register_user(client,"regular@example.com")
    assert client.post("/api/v1/users",json={"email":"new@example.com","password":"long-enough-password","role":"VASP","vasp_identifier":"EXCHANGE-ALPHA"},headers=member).status_code==403
    admin=create_admin(client)
    created=client.post("/api/v1/users",json={"email":"new@example.com","password":"long-enough-password","role":"VASP","vasp_identifier":"EXCHANGE-ALPHA"},headers=admin)
    assert created.status_code==201,created.text
    assert created.json()["vasp_identifier"]=="EXCHANGE-ALPHA"
    assert "password" not in created.text and "password_hash" not in created.text
    assert client.post("/api/v1/users",json={"email":"new@example.com","password":"long-enough-password"},headers=admin).status_code==409
    changed=client.patch("/api/v1/vasps/EXCHANGE-ALPHA",json={"name":"Alpha Exchange Updated","jurisdiction":"gb"},headers=admin)
    assert changed.status_code==200 and changed.json()["jurisdiction"]=="GB"
    assert changed.json()["integration_status"]=="LOCAL_DEMO_ADAPTER"
    assert changed.json()["connection_status"]=="NOT_CONNECTED"
    assert client.patch("/api/v1/vasps/EXCHANGE-ALPHA",json={"name":"Not allowed"},headers=member).status_code==403

def test_compliance_findings_network_rules_resolution_and_scope(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    outsider_id,outsider=register_user(client,"gamma@example.com")
    with SessionLocal() as db:
        db.add(m.VASP(identifier="EXCHANGE-GAMMA",name="Exchange Gamma",jurisdiction="US",status="ACTIVE")); db.commit()
    attach_user(outsider_id,"EXCHANGE-GAMMA")
    body=request_body(amount=10000); body["asset"]="DOGE"; body["network"]="UNKNOWN-CHAIN"
    result=client.post("/api/v1/compliance/requests",json=body,headers=alpha)
    assert result.status_code==201,result.text
    assert result.json()["status"]=="REVIEW_REQUIRED"
    request_id=result.json()["request_id"]
    assert set(result.json()["risk_indicators"])=={"HIGH_VALUE_REVIEW","UNRECOGNIZED_NETWORK","UNRECOGNIZED_ASSET"}
    assert client.get("/api/v1/compliance/findings",headers=alpha).status_code==200
    assert len(client.get("/api/v1/compliance/findings",headers=beta).json())==3
    assert client.get("/api/v1/compliance/findings",headers=outsider).status_code==200
    assert client.get("/api/v1/compliance/findings",headers=outsider).json()==[]
    detail=client.get(f"/api/v1/compliance/requests/{request_id}",headers=alpha).json()
    assert detail["network"]=="UNKNOWN-CHAIN" and detail["risk"]["score"]==100
    assert len(detail["findings"])==3
    finding_id=detail["findings"][0]["id"]
    assert client.patch(f"/api/v1/compliance/findings/{finding_id}/resolution",json={"note":"verified by operator"},headers=alpha).status_code==403
    admin=create_admin(client)
    resolved=client.patch(f"/api/v1/compliance/findings/{finding_id}/resolution",json={"note":"verified by operator"},headers=admin)
    assert resolved.status_code==200 and resolved.json()["resolution_state"]=="RESOLVED"
    assert resolved.json()["resolution_note"]=="verified by operator"
    assert client.patch(f"/api/v1/compliance/findings/{finding_id}/resolution",json={"note":"second attempt"},headers=admin).status_code==409
    assert client.get("/api/v1/compliance/findings",params={"severity":"HIGH","resolution_state":"RESOLVED"},headers=admin).json()[0]["finding_type"]=="HIGH_VALUE_REVIEW"

def test_findings_route_distinguishes_auth_scope_from_empty_results(client):
    assert client.get("/api/v1/compliance/findings").status_code==401

    alpha_id,alpha=register_user(client,"assigned-risk@example.com")
    with SessionLocal() as db:
        vasp=db.query(m.VASP).filter_by(identifier="EXCHANGE-ALPHA").first()
        if not vasp:
            vasp=m.VASP(identifier="EXCHANGE-ALPHA",name="Exchange Alpha",jurisdiction="US",status="ACTIVE")
            db.add(vasp); db.commit()
    attach_user(alpha_id,"EXCHANGE-ALPHA")

    empty=client.get("/api/v1/compliance/findings",headers=alpha)
    assert empty.status_code==200
    assert empty.json()==[]
    assert empty.headers["x-total-count"]=="0"

    _,unassigned=register_user(client,"unassigned-risk@example.com")
    denied=client.get("/api/v1/compliance/findings",headers=unassigned)
    assert denied.status_code==403
    assert denied.json()["detail"]=="User must be associated with a VASP"

def test_audit_server_search_pagination_and_details(client):
    admin=create_admin(client)
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    client.post("/api/v1/compliance/requests",json=request_body(),headers=alpha)
    assert client.post("/api/v1/auth/login",json={"email":"absent@example.com","password":"bad-password"}).status_code==401
    page=client.get("/api/v1/audit",params={"search":"LOCAL_ADAPTER_DELIVERED","limit":1,"offset":0},headers=admin)
    assert page.status_code==200 and len(page.json())==1
    assert page.headers["x-total-count"]=="1"
    event=page.json()[0]
    assert event["actor_email"]=="alpha@example.com" and event["result"]=="SUCCESS"
    detail=client.get(f"/api/v1/audit/{event['id']}",headers=admin)
    assert detail.status_code==200 and detail.json()["details"]["transport"]=="LOCAL_IN_PROCESS_ADAPTER"
    assert client.get("/api/v1/audit/999999",headers=admin).status_code==404
    failed=client.get("/api/v1/audit",params={"action":"LOGIN_FAILED"},headers=admin).json()
    assert failed and failed[0]["result"]=="FAILURE"
    assert "Jane" not in detail.text and "wallet_address" not in detail.text

def test_repeatable_demo_seed_creates_fictional_workflows_once(client):
    from app.scripts.seed_demo import seed_demo
    create_admin(client)
    credentials=("admin@example.com","admin-password-long","alpha.demo@example.com","demo-alpha-password","beta.demo@example.com","demo-beta-password")
    first=seed_demo(client,*credentials)
    second=seed_demo(client,*credentials)
    assert first==second
    assert {key:value["status"] for key,value in first.items() if key!="validation_failure"}=={
        "awaiting_ack":"TRANSMITTED",
        "normal":"ACKNOWLEDGED",
        "review-required":"REVIEW_REQUIRED",
        "rejected":"REJECTED",
        "completed":"COMPLETED",
    }
    assert first["validation_failure"]=={"http_status":422,"persisted":False}
    with SessionLocal() as db:
        assert db.query(m.ComplianceRequest).count()==5
        assert db.query(m.ExchangeMessage).count()==5
        assert db.query(m.AuditLog).filter_by(action="IDENTITY_PAYLOAD_ACCESSED").count()==5
        assert db.query(m.StatusHistory).filter_by(to_status="COMPLETED").count()==1

    beta_login=client.post("/api/v1/auth/login",json={"email":credentials[4],"password":credentials[5]}).json()
    beta={"Authorization":f"Bearer {beta_login['access_token']}"}
    awaiting_id=first["awaiting_ack"]["request_id"]
    acknowledged=client.post(f"/api/v1/compliance/requests/{awaiting_id}/decision",json={"status":"ACKNOWLEDGED"},headers=beta)
    assert acknowledged.status_code==200 and acknowledged.json()["status"]=="ACKNOWLEDGED"
    after_receiver_action=seed_demo(client,*credentials)
    assert after_receiver_action["awaiting_ack"]=={"request_id":awaiting_id,"status":"ACKNOWLEDGED"}
    with SessionLocal() as db:
        assert db.query(m.ComplianceRequest).count()==5

def test_transaction_filters_use_persisted_scores_routes_dates_and_exact_order(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    low=request_body(); low["transaction_reference"]="filter-low-001"
    high=request_body(amount=10000); high["transaction_reference"]="filter-high-001"
    assert client.post("/api/v1/compliance/requests",json=low,headers=alpha).status_code==201
    assert client.post("/api/v1/compliance/requests",json=high,headers=alpha).status_code==201
    today=datetime.now(timezone.utc).date().isoformat()
    scoped=client.get("/api/v1/compliance/requests",params={"risk_band":"HIGH","asset":"btc","sending_vasp_identifier":"exchange-alpha","receiving_vasp_identifier":"exchange-beta","created_from":today,"created_to":today,"sort_by":"risk_score","sort_order":"desc"},headers=alpha)
    assert scoped.status_code==200,scoped.text
    assert scoped.headers["x-total-count"]=="1"
    assert scoped.json()[0]["transaction_reference"]=="filter-high-001"
    assert scoped.json()[0]["risk_score"]==55
    sorted_rows=client.get("/api/v1/compliance/requests",params={"sort_by":"amount","sort_order":"asc"},headers=alpha).json()
    assert [row["transaction_reference"] for row in sorted_rows]==["filter-low-001","filter-high-001"]
    low_rows=client.get("/api/v1/compliance/requests",params={"risk_band":"LOW","sort_by":"amount","sort_order":"asc"},headers=alpha)
    assert low_rows.status_code==200 and low_rows.headers["x-total-count"]=="1"
    assert low_rows.json()[0]["risk_score"]==0
    assert client.get("/api/v1/compliance/requests",params={"created_from":"2026-11-23","created_to":"2026-11-22"},headers=alpha).status_code==422
    assert client.get("/api/v1/compliance/requests",params={"risk_band":"UNKNOWN"},headers=alpha).status_code==422

def test_analytics_history_findings_and_filters_remain_vasp_scoped(client):
    alpha_id,alpha=register_user(client,"alpha@example.com"); attach_user(alpha_id,"EXCHANGE-ALPHA")
    beta_id,beta=register_user(client,"beta@example.com"); attach_user(beta_id,"EXCHANGE-BETA")
    gamma_id,gamma=register_user(client,"gamma@example.com")
    with SessionLocal() as db:
        db.add(m.VASP(identifier="EXCHANGE-GAMMA",name="Exchange Gamma",jurisdiction="US",status="ACTIVE")); db.commit()
    attach_user(gamma_id,"EXCHANGE-GAMMA")
    alpha_body=request_body(amount=10000); alpha_body["transaction_reference"]="alpha-visible-001"
    gamma_body=request_body(amount=20000); gamma_body["transaction_reference"]="gamma-hidden-001"
    assert client.post("/api/v1/compliance/requests",json=alpha_body,headers=alpha).status_code==201
    assert client.post("/api/v1/compliance/requests",json=gamma_body,headers=gamma).status_code==201

    alpha_rows=client.get("/api/v1/compliance/requests",params={"sending_vasp_identifier":"EXCHANGE-GAMMA"},headers=alpha)
    assert alpha_rows.status_code==200 and alpha_rows.json()==[]
    alpha_summary=client.get("/api/v1/analytics",params={"period":"7d"},headers=alpha)
    assert alpha_summary.status_code==200,alpha_summary.text
    alpha_data=alpha_summary.json()
    assert alpha_data["total_requests"]==1
    assert alpha_data["finding_statistics"]["HIGH"]==1
    assert alpha_data["finding_type_statistics"]["HIGH_VALUE_REVIEW"]["HIGH"]==1
    assert alpha_data["risk_assessment_count"]==1 and alpha_data["maximum_risk_score"]==55
    assert len(alpha_data["activity_series"]["points"])==7
    assert sum(point["started"] for point in alpha_data["activity_series"]["points"])==1
    assert all("gamma-hidden-001" not in str(activity) for activity in alpha_data["recent_activities"])
    assert any(activity.get("transaction_reference")=="alpha-visible-001" and activity.get("request_status")=="REVIEW_REQUIRED" for activity in alpha_data["recent_activities"])
    all_time=client.get("/api/v1/analytics",params={"period":"all"},headers=alpha).json()["activity_series"]
    assert all_time["bucket"]=="month" and sum(point["started"] for point in all_time["points"])==1
    gamma_data=client.get("/api/v1/analytics",headers=gamma).json()
    assert gamma_data["total_requests"]==1
    assert sum(point["started"] for point in gamma_data["activity_series"]["points"])==1
    assert client.get("/api/v1/analytics",params={"period":"yesterday"},headers=alpha).status_code==422
