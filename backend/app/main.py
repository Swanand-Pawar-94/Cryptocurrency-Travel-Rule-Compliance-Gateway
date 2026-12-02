from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, Header, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy.orm import Session, aliased
from sqlalchemy import case, func, or_
from sqlalchemy.exc import IntegrityError
from jose import JWTError
from uuid import uuid4
from datetime import datetime, timezone, timedelta, date, time
import hashlib, json, secrets
from typing import Literal
from .db import Base, engine, get_db, SessionLocal
from . import models as m
from .schemas import RegisterIn, LoginIn, TokenOut, VaspIn, VaspUpdate, ComplianceRequestIn, StatusUpdate, RequestDecision, UserActiveUpdate, UserRoleUpdate, AdminUserCreate, FindingResolution
from .security import hash_password, create_access_token, decode_token, issue_credential, hash_credential, encrypt, sign_payload, decrypt, verify_payload
from .config import settings
from .services.compliance import evaluate_request, risk_score
from .services.standardization import STANDARDIZATION_VERSION, standardize_exchange
from .services.demo_provisioning import (
    ProvisioningConfigurationError,
    ProvisioningConflict,
    provision_demo_accounts,
)
from .services.authentication import authenticate_user
from .diagnostics import emit_diagnostic

oauth = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

def record_status(db, req, status, actor=None, note=None):
    allowed={"INITIATED":{"VALIDATING"},"VALIDATING":{"TRANSMITTED","REJECTED"},"TRANSMITTED":{"ACKNOWLEDGED","REVIEW_REQUIRED","REJECTED"},"ACKNOWLEDGED":{"REVIEW_REQUIRED","REJECTED","COMPLETED"},"REVIEW_REQUIRED":{"ACKNOWLEDGED","REJECTED"},"REJECTED":set(),"COMPLETED":set()}
    old=req.status
    if status not in allowed.get(old,set()): raise HTTPException(409,f"Invalid status transition: {old} to {status}")
    req.status=status
    db.add(m.StatusHistory(request_id=req.request_id, from_status=old, to_status=status, actor_id=actor, note=note))

def record_initial_status(db, req, actor):
    db.add(m.StatusHistory(request_id=req.request_id, from_status=None, to_status="INITIATED", actor_id=actor, note="Request created by sending VASP"))

def log_event(db, action, resource, resource_id=None, actor=None, vasp=None, details=None):
    # Audit context is intentionally metadata-only; never pass identity payloads,
    # credentials, tokens, or request bodies here.
    safe_details = {"result": "SUCCESS", **(details or {})}
    db.add(m.AuditLog(actor_id=actor, vasp_id=vasp, action=action, resource_type=resource, resource_id=str(resource_id) if resource_id else None, details=safe_details))

def utc_datetime(value):
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)

def vasp_interoperability(v):
    return {
        "integration_status": "REMOTE_ENDPOINT_CONFIGURED" if v.endpoint else "LOCAL_DEMO_ADAPTER",
        "connection_status": "NOT_CONNECTED",
        "endpoint_configured": bool(v.endpoint),
    }

def serialize_finding(finding, request=None):
    result = {
        "id": finding.id,
        "request_id": finding.request_id,
        "finding_type": finding.finding_type,
        "severity": finding.severity,
        "title": finding.title,
        "description": finding.description,
        "reason": finding.reason,
        "resolution_state": finding.resolution_state,
        "resolution_note": finding.resolution_note,
        "resolved_by": finding.resolved_by,
        "resolved_at": utc_datetime(finding.resolved_at),
        "created_at": utc_datetime(finding.created_at),
    }
    if request is not None:
        result.update({
            "transaction_reference": request.transaction_reference,
            "asset": request.asset,
            "network": request.network,
            "amount": format(request.amount, "f"),
            "request_status": request.status,
            "sending_vasp": {"identifier": request.sending_vasp.identifier, "name": request.sending_vasp.name},
            "receiving_vasp": {"identifier": request.receiving_vasp.identifier, "name": request.receiving_vasp.name},
        })
    return result

def current_user(token: str = Depends(oauth), db: Session = Depends(get_db)):
    try: uid=int(decode_token(token)["sub"])
    except (JWTError, ValueError, TypeError, KeyError): raise HTTPException(401, "Invalid or expired access token", headers={"WWW-Authenticate":"Bearer"})
    user=db.get(m.User,uid)
    if not user or not user.is_active: raise HTTPException(401,"Inactive or unknown user")
    return user

def require_admin(user=Depends(current_user)):
    if user.role.name != "ADMIN": raise HTTPException(403,"Administrator role required")
    return user

def ensure_scope(user, vasp_id):
    if user.role.name != "ADMIN" and user.vasp_id != vasp_id: raise HTTPException(403,"VASP access is restricted")

def serialize_request(item, direction="ALL"):
    return {
        "request_id": item.request_id,
        "status": item.status,
        "asset": item.asset,
        "network": item.network,
        "amount": format(item.amount, "f"),
        "transaction_reference": item.transaction_reference,
        "created_at": utc_datetime(item.created_at),
        "updated_at": utc_datetime(item.updated_at),
        "direction": direction,
        "sending_vasp": {"id": item.sending_vasp.id, "identifier": item.sending_vasp.identifier, "name": item.sending_vasp.name},
        "receiving_vasp": {"id": item.receiving_vasp.id, "identifier": item.receiving_vasp.identifier, "name": item.receiving_vasp.name},
    }

def find_request(db, request_id):
    request = db.query(m.ComplianceRequest).filter_by(request_id=request_id).first()
    if not request: raise HTTPException(404, "Request not found")
    return request

def verify_stored_message(message):
    try:
        envelope = decrypt(message.payload["encrypted_envelope"])
        canonical = json.dumps(envelope, sort_keys=True, separators=(",", ":")).encode()
        valid = (
            envelope.get("request_id") == message.request_id
            and hashlib.sha256(canonical).hexdigest() == message.integrity_hash
            and verify_payload(canonical, message.signature)
        )
    except Exception:
        valid = False
        envelope = None
    if not valid: raise HTTPException(409, "Stored exchange payload failed integrity verification")
    return envelope

@asynccontextmanager
async def lifespan(app):
    with SessionLocal() as db:
        for role in ("ADMIN","VASP"):
            if not db.query(m.Role).filter_by(name=role).first(): db.add(m.Role(name=role))
        db.commit()
        if settings.bootstrap_admin_email and settings.bootstrap_admin_password and not db.query(m.User).filter_by(email=settings.bootstrap_admin_email.lower()).first():
            admin_role=db.query(m.Role).filter_by(name="ADMIN").one()
            db.add(m.User(email=settings.bootstrap_admin_email.lower(),password_hash=hash_password(settings.bootstrap_admin_password),role=admin_role))
            db.commit()
        if settings.demo_seed and not db.query(m.VASP).first():
            for ident,name in (("EXCHANGE-ALPHA","Exchange Alpha"),("EXCHANGE-BETA","Exchange Beta")):
                db.add(m.VASP(identifier=ident,name=name,jurisdiction="US",status="ACTIVE"))
            db.commit()
    yield

app=FastAPI(title="Cryptocurrency Travel Rule Compliance Gateway", version="1.0.0", description="Travel Rule information exchange demo. Does not transfer or approve blockchain transactions.", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[x.strip() for x in settings.cors_origins.split(",") if x.strip()], allow_credentials=True, allow_methods=["*"], allow_headers=["*"], expose_headers=["X-Total-Count","X-Limit","X-Offset"])

@app.exception_handler(Exception)
async def unexpected_error(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"error":"internal_error","message":"An unexpected error occurred","request_id":str(uuid4())})

@app.exception_handler(RequestValidationError)
async def safe_validation_error(request: Request, exc: RequestValidationError):
    # Omit Pydantic's `input` field so identity values and passwords are not echoed.
    errors = [{"loc": error.get("loc", ()), "msg": error.get("msg", "Invalid value"), "type": error.get("type", "value_error")} for error in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": errors})

@app.get("/health")
def health(db: Session=Depends(get_db)):
    try: db.execute(func.now())
    except Exception: raise HTTPException(503,"Database unavailable")
    return {"status":"ok","database":"connected"}

@app.post("/api/v1/auth/register", status_code=201)
def register(body:RegisterIn, db:Session=Depends(get_db)):
    if db.query(m.User).filter_by(email=body.email.lower()).first(): raise HTTPException(409,"Email already registered")
    role=db.query(m.Role).filter_by(name="VASP").one()
    if body.vasp_identifier: raise HTTPException(400,"VASP membership can only be assigned by an administrator")
    user=m.User(email=body.email.lower(),mobile_number=body.mobile_number,password_hash=hash_password(body.password),role=role)
    try:
        db.add(user); db.flush(); log_event(db,"USER_REGISTERED","user",user.id,user.id); db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409,"Email already registered")
    return {"id":user.id,"email":user.email,"role":"VASP"}

@app.post("/api/v1/auth/login", response_model=TokenOut)
def login(body:LoginIn, db:Session=Depends(get_db)):
    result=authenticate_user(db,body.email,body.password)
    if result.user is None:
        log_event(db,"LOGIN_FAILED","user",actor=None,details={"result":"FAILURE"}); db.commit(); raise HTTPException(401,"Invalid email or password")
    user=result.user
    log_event(db,"LOGIN_SUCCEEDED","user",user.id,user.id,user.vasp_id); db.commit()
    return {"access_token":create_access_token(str(user.id))}

@app.post("/api/v1/internal/demo-provisioning", include_in_schema=False)
def provision_demo_accounts_once(
    x_demo_provisioning_token: str | None = Header(default=None, alias="X-Demo-Provisioning-Token", max_length=256),
    db:Session=Depends(get_db),
):
    configured_token = settings.demo_provisioning_token
    if settings.app_env != "production" or configured_token is None:
        emit_diagnostic("demo_provisioning",decision="unavailable",reason="not_enabled")
        raise HTTPException(404,"Not found")
    expected = configured_token.get_secret_value()
    if (
        not x_demo_provisioning_token
        or not x_demo_provisioning_token.isascii()
        or not secrets.compare_digest(x_demo_provisioning_token, expected)
    ):
        emit_diagnostic("demo_provisioning",decision="rejected",reason="invalid_operator_token",token_present=bool(x_demo_provisioning_token))
        raise HTTPException(401,"Invalid provisioning token")
    try:
        result=provision_demo_accounts(db, settings)
        emit_diagnostic("demo_provisioning",decision="completed",accounts_created=sum(value=="created" for value in result["accounts"].values()),accounts_existing=sum(value=="existing_unchanged" for value in result["accounts"].values()))
        return {"status":"completed", **result}
    except ProvisioningConfigurationError:
        emit_diagnostic("demo_provisioning",decision="failed",reason="invalid_account_configuration")
        raise HTTPException(503,"Demo provisioning account settings are incomplete or invalid")
    except ProvisioningConflict as exc:
        emit_diagnostic("demo_provisioning",decision="failed",reason="record_conflict")
        raise HTTPException(409,str(exc))

@app.get("/api/v1/auth/me")
def me(user=Depends(current_user)):
    return {"id":user.id,"email":user.email,"mobile_number":user.mobile_number,"role":user.role.name,"vasp_id":user.vasp_id,"vasp_identifier":user.vasp.identifier if user.vasp else None,"vasp_name":user.vasp.name if user.vasp else None}

@app.get("/api/v1/users")
def list_users(search:str|None=Query(default=None,max_length=120), db:Session=Depends(get_db), user=Depends(require_admin)):
    q=db.query(m.User)
    if search: q=q.filter(m.User.email.ilike(f"%{search.strip()}%"))
    rows=q.order_by(m.User.created_at.desc()).limit(250).all()
    return [{"id":x.id,"email":x.email,"mobile_number":x.mobile_number,"role":x.role.name,"is_active":x.is_active,"vasp_id":x.vasp_id,"vasp_identifier":x.vasp.identifier if x.vasp else None,"created_at":utc_datetime(x.created_at)} for x in rows]

@app.post("/api/v1/users", status_code=201)
def create_user(body:AdminUserCreate, db:Session=Depends(get_db), user=Depends(require_admin)):
    email=body.email.lower()
    if db.query(m.User).filter_by(email=email).first(): raise HTTPException(409,"Email already registered")
    role=db.query(m.Role).filter_by(name=body.role).one()
    vasp=None
    if body.role=="VASP" and body.vasp_identifier:
        vasp=db.query(m.VASP).filter_by(identifier=body.vasp_identifier.strip().upper()).first()
        if not vasp: raise HTTPException(404,"VASP not found")
        if vasp.status!="ACTIVE": raise HTTPException(422,"User membership can only be assigned to an active VASP")
    if body.role=="ADMIN" and body.vasp_identifier:
        raise HTTPException(422,"Administrator accounts cannot have VASP membership")
    account=m.User(email=email,mobile_number=body.mobile_number,password_hash=hash_password(body.password),role=role,vasp=vasp)
    try:
        db.add(account); db.flush()
        log_event(db,"USER_CREATED","user",account.id,user.id,vasp.id if vasp else None,{"role":body.role,"membership_assigned":bool(vasp)})
        db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409,"Email already registered")
    return {"id":account.id,"email":account.email,"mobile_number":account.mobile_number,"role":account.role.name,"is_active":account.is_active,"vasp_identifier":vasp.identifier if vasp else None,"created_at":utc_datetime(account.created_at)}

@app.patch("/api/v1/users/{user_id}/active")
def set_user_active(user_id:int,body:UserActiveUpdate,db:Session=Depends(get_db),user=Depends(require_admin)):
    target=db.get(m.User,user_id)
    if not target: raise HTTPException(404,"User not found")
    if target.id==user.id and not body.is_active: raise HTTPException(409,"An administrator cannot deactivate the current account")
    if target.role.name=="ADMIN" and target.is_active and not body.is_active:
        active_admins=db.query(m.User).join(m.Role).filter(m.Role.name=="ADMIN",m.User.is_active.is_(True)).count()
        if active_admins<=1: raise HTTPException(409,"The last active administrator cannot be deactivated")
    target.is_active=body.is_active
    log_event(db,"USER_ACTIVATED" if body.is_active else "USER_DEACTIVATED","user",target.id,user.id,target.vasp_id)
    db.commit()
    return {"id":target.id,"is_active":target.is_active}

@app.patch("/api/v1/users/{user_id}/role")
def set_user_role(user_id:int,body:UserRoleUpdate,db:Session=Depends(get_db),user=Depends(require_admin)):
    target=db.get(m.User,user_id); role=db.query(m.Role).filter_by(name=body.role).first()
    if not target or not role: raise HTTPException(404,"User or role not found")
    if target.role.name=="ADMIN" and body.role!="ADMIN" and target.is_active:
        active_admins=db.query(m.User).join(m.Role).filter(m.Role.name=="ADMIN",m.User.is_active.is_(True)).count()
        if active_admins<=1: raise HTTPException(409,"The last active administrator cannot be demoted")
    if target.role.name!=body.role:
        target.role=role
        if body.role=="ADMIN": target.vasp_id=None
        log_event(db,"USER_ROLE_CHANGED","user",target.id,user.id,target.vasp_id)
        db.commit()
    return {"id":target.id,"role":target.role.name,"vasp_id":target.vasp_id}

@app.patch("/api/v1/users/{user_id}/vasp")
def assign_user_vasp(user_id:int,identifier:str|None=None,db:Session=Depends(get_db),user=Depends(require_admin)):
    target=db.get(m.User,user_id)
    if not target: raise HTTPException(404,"User not found")
    if target.role.name!="VASP": raise HTTPException(422,"Only VASP-role users can be assigned to a VASP")
    if identifier is None:
        previous_vasp=target.vasp_id
        target.vasp_id=None
        log_event(db,"USER_VASP_UNASSIGNED","user",target.id,user.id,previous_vasp)
        db.commit()
        return {"user_id":target.id,"vasp_identifier":None}
    v=db.query(m.VASP).filter_by(identifier=identifier).first()
    if not v: raise HTTPException(404,"VASP not found")
    if v.status!="ACTIVE": raise HTTPException(422,"User membership can only be assigned to an active VASP")
    target.vasp_id=v.id; log_event(db,"USER_VASP_ASSIGNED","user",target.id,user.id,v.id); db.commit()
    return {"user_id":target.id,"vasp_identifier":v.identifier}

@app.post("/api/v1/vasps",status_code=201)
def register_vasp(body:VaspIn, db:Session=Depends(get_db), user=Depends(current_user)):
    if db.query(m.VASP).filter_by(identifier=body.identifier).first(): raise HTTPException(409,"Identifier already exists")
    v=m.VASP(**body.model_dump(),status="PENDING")
    try:
        db.add(v); db.flush(); log_event(db,"VASP_REGISTERED","vasp",v.identifier,user.id); db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409,"Identifier already exists")
    return {"id":v.id,"identifier":v.identifier,"name":v.name,"status":v.status}

@app.get("/api/v1/vasps")
def list_vasps(search:str|None=Query(default=None,max_length=120), status:Literal["PENDING","ACTIVE","SUSPENDED","REJECTED"]|None=None, db:Session=Depends(get_db), user=Depends(current_user)):
    q=db.query(m.VASP)
    if search:
        search=search.strip()
        q=q.filter(m.VASP.name.ilike(f"%{search}%")|m.VASP.identifier.ilike(f"%{search}%"))
    if status: q=q.filter_by(status=status)
    return [{"id":v.id,"identifier":v.identifier,"name":v.name,"jurisdiction":v.jurisdiction,"status":v.status,**vasp_interoperability(v)} for v in q.order_by(m.VASP.name).all()]

@app.get("/api/v1/vasps/{identifier}")
def get_vasp(identifier:str,db:Session=Depends(get_db), user=Depends(current_user)):
    v=db.query(m.VASP).filter_by(identifier=identifier).first()
    if not v: raise HTTPException(404,"VASP not found")
    members=db.query(m.User).filter_by(vasp_id=v.id).count()
    return {"id":v.id,"identifier":v.identifier,"name":v.name,"jurisdiction":v.jurisdiction,"status":v.status,"member_count":members,"created_at":utc_datetime(v.created_at),**vasp_interoperability(v)}

@app.patch("/api/v1/vasps/{identifier}")
def update_vasp(identifier:str,body:VaspUpdate,db:Session=Depends(get_db),user=Depends(require_admin)):
    v=db.query(m.VASP).filter_by(identifier=identifier).first()
    if not v: raise HTTPException(404,"VASP not found")
    changes={}
    if body.name is not None: v.name=body.name; changes["name_changed"]=True
    if body.jurisdiction is not None: v.jurisdiction=body.jurisdiction; changes["jurisdiction_changed"]=True
    log_event(db,"VASP_PROFILE_UPDATED","vasp",identifier,user.id,v.id,changes); db.commit()
    return {"id":v.id,"identifier":v.identifier,"name":v.name,"jurisdiction":v.jurisdiction,"status":v.status,**vasp_interoperability(v)}

@app.post("/api/v1/vasps/{identifier}/credentials",status_code=201)
def create_credential(identifier:str,label:str=Query(default="demo",min_length=1,max_length=80),db:Session=Depends(get_db),user=Depends(require_admin)):
    v=db.query(m.VASP).filter_by(identifier=identifier).first()
    if not v: raise HTTPException(404,"VASP not found")
    raw,digest=issue_credential(); db.add(m.VaspCredential(vasp_id=v.id,key_hash=digest,label=label.strip())); log_event(db,"VASP_CREDENTIAL_ISSUED","vasp_credential",label.strip(),user.id,v.id); db.commit()
    return {"credential":raw,"warning":"Copy this value now; it cannot be retrieved later."}

@app.patch("/api/v1/vasps/{identifier}/status")
def set_vasp_status(identifier:str,status:str,db:Session=Depends(get_db),user=Depends(require_admin)):
    if status not in {"ACTIVE","SUSPENDED","REJECTED"}: raise HTTPException(422,"Unsupported VASP status")
    v=db.query(m.VASP).filter_by(identifier=identifier).first()
    if not v: raise HTTPException(404,"VASP not found")
    old=v.status; v.status=status; log_event(db,"VASP_STATUS_CHANGED","vasp",identifier,user.id,v.id,{"from_status":old,"to_status":status}); db.commit(); return {"identifier":identifier,"status":status}

@app.post("/api/v1/compliance/requests",status_code=201)
def create_request(body:ComplianceRequestIn, response:Response, idempotency_key:str|None=Header(default=None,alias="Idempotency-Key",max_length=128), db:Session=Depends(get_db), user=Depends(current_user)):
    sender=db.get(m.VASP,user.vasp_id) if user.vasp_id else None
    if user.role.name=="ADMIN":
        # Production demo provisioning uses explicit demo identifiers. Keep the
        # legacy identifier as a fallback for existing isolated local fixtures.
        sender=None
        for identifier in ("ALPHA-DEMO-001", "EXCHANGE-ALPHA"):
            candidate=db.query(m.VASP).filter_by(identifier=identifier,status="ACTIVE").first()
            if candidate:
                sender=candidate
                break
    if not sender: raise HTTPException(403,"User must be associated with a sending VASP")
    if sender.status!="ACTIVE": raise HTTPException(403,"Sending VASP is not active")
    ensure_scope(user,sender.id)
    body_dump=body.model_dump(mode="json",by_alias=True)
    body_dump["amount"]=format(body.amount.normalize(),"f")
    request_digest=hashlib.sha256(json.dumps(body_dump,sort_keys=True,separators=(",",":")).encode()).hexdigest()
    if idempotency_key:
        existing=db.query(m.ComplianceRequest).filter_by(idempotency_key=idempotency_key).first()
        if existing:
            if existing.sending_vasp_id != sender.id: raise HTTPException(409,"Idempotency key already used")
            if existing.idempotency_digest != request_digest: raise HTTPException(409,"Idempotency key reused with different request content")
            response.status_code=200
            return {"request_id":existing.request_id,"status":existing.status,"delivered":True,"acknowledged":existing.status=="ACKNOWLEDGED","idempotent_replay":True,"blockchain_transaction_approved":False}
    receiver=db.query(m.VASP).filter_by(identifier=body.receiving_vasp_identifier).first()
    if not receiver or receiver.status!="ACTIVE": raise HTTPException(422,"Receiving VASP is unknown or inactive")
    if sender.id==receiver.id: raise HTTPException(422,"Sending and receiving VASPs must differ")
    if db.query(m.ComplianceRequest.id).filter_by(sending_vasp_id=sender.id,transaction_reference=body.transaction_reference).first():
        raise HTTPException(409,"Transaction reference already exists for this sending VASP")
    request=m.ComplianceRequest(request_id=str(uuid4()),idempotency_key=idempotency_key,idempotency_digest=request_digest if idempotency_key else None,sending_vasp_id=sender.id,receiving_vasp_id=receiver.id,asset=body.asset,network=body.network,amount=body.amount,legacy_amount=body.amount,wallet_address=encrypt({"wallet_address":body.wallet_address}),transaction_reference=body.transaction_reference,created_by=user.id)
    try:
        db.add(request); db.flush()
    except IntegrityError:
        db.rollback()
        if idempotency_key:
            existing=db.query(m.ComplianceRequest).filter_by(idempotency_key=idempotency_key).first()
            if existing and existing.sending_vasp_id==sender.id and existing.idempotency_digest==request_digest:
                response.status_code=200
                return {"request_id":existing.request_id,"status":existing.status,"delivered":True,"acknowledged":existing.status=="ACKNOWLEDGED","idempotent_replay":True,"blockchain_transaction_approved":False}
        duplicate_reference=db.query(m.ComplianceRequest.id).filter_by(sending_vasp_id=sender.id,transaction_reference=body.transaction_reference).first()
        if duplicate_reference:
            raise HTTPException(409,"Transaction reference already exists for this sending VASP")
        raise HTTPException(409,"Request conflicts with an existing request constraint")
    record_initial_status(db,request,user.id)
    # Identity payload fields are encrypted as a compact envelope at rest.
    for kind, ident in (("originator",body.originator),("beneficiary",body.beneficiary)):
        raw=ident.model_dump(exclude_none=True,by_alias=True)
        db.add(m.Identity(origin_request_id=request.id if kind=="originator" else None,beneficiary_request_id=request.id if kind=="beneficiary" else None,person_type="NATURAL" if "naturalPerson" in raw else "LEGAL",data={"encrypted":encrypt(raw)}))
    finding_specs=evaluate_request(body,settings.review_threshold_amount,settings.supported_assets,settings.supported_networks)
    indicators=[item["finding_type"] for item in finding_specs]
    for finding_spec in finding_specs:
        db.add(m.ComplianceFinding(request_id=request.request_id,**finding_spec))
    db.add(m.RiskAssessment(request_id=request.request_id,score=risk_score(finding_specs),indicators=indicators,disposition="REVIEW" if finding_specs else "CLEAR"))
    record_status(db,request,"VALIDATING",user.id,"Required field and identity structure checks passed")
    log_event(db,"COMPLIANCE_VALIDATION_PASSED","compliance_request",request.request_id,user.id,sender.id,{"standardization_version":STANDARDIZATION_VERSION,"finding_count":len(finding_specs)})
    # Local receiver adapter stores an encrypted delivery for the receiver's authenticated inbox.
    envelope={"request_id":request.request_id,"asset":request.asset,"network":request.network,"amount":format(body.amount,"f"),"wallet_address":body.wallet_address,"transaction_reference":body.transaction_reference,**standardize_exchange(body)}
    payload=json.dumps(envelope,sort_keys=True,separators=(",",":")).encode(); digest=hashlib.sha256(payload).hexdigest()
    msg=m.ExchangeMessage(request_id=request.request_id,sender_vasp_id=sender.id,receiver_vasp_id=receiver.id,message_type="COMPLIANCE_REQUEST",payload={"encrypted_envelope":encrypt(envelope)},signature=sign_payload(payload),integrity_hash=digest)
    db.add(msg); record_status(db,request,"TRANSMITTED",user.id,"Delivered to the local receiving-VASP inbox")
    log_event(db,"LOCAL_ADAPTER_DELIVERED","compliance_request",request.request_id,user.id,sender.id,{"transport":"LOCAL_IN_PROCESS_ADAPTER","receiver_vasp_id":receiver.id})
    if finding_specs:
        record_status(db,request,"REVIEW_REQUIRED",None,"One or more configured deterministic rules require attention")
        log_event(db,"RISK_REVIEW_FLAGGED","compliance_request",request.request_id,None,sender.id,{"finding_types":indicators,"score":risk_score(finding_specs)})
    log_event(db,"COMPLIANCE_REQUEST_CREATED","compliance_request",request.request_id,user.id,sender.id,{"status":request.status,"network":request.network})
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if idempotency_key:
            existing=db.query(m.ComplianceRequest).filter_by(idempotency_key=idempotency_key).first()
            if existing and existing.sending_vasp_id==sender.id and existing.idempotency_digest==request_digest:
                response.status_code=200
                return {"request_id":existing.request_id,"status":existing.status,"delivered":True,"acknowledged":existing.status=="ACKNOWLEDGED","idempotent_replay":True,"blockchain_transaction_approved":False}
        duplicate_reference=db.query(m.ComplianceRequest.id).filter_by(sending_vasp_id=sender.id,transaction_reference=body.transaction_reference).first()
        if duplicate_reference:
            raise HTTPException(409,"Transaction reference already exists for this sending VASP")
        raise HTTPException(409,"Request conflicts with an existing request constraint")
    return {"request_id":request.request_id,"status":request.status,"delivered":True,"acknowledged":False,"risk_indicators":indicators,"standardization_version":STANDARDIZATION_VERSION,"blockchain_transaction_approved":False}

@app.get("/api/v1/compliance/requests")
def list_requests(response:Response, search:str|None=Query(default=None,max_length=120), status:Literal["INITIATED","VALIDATING","TRANSMITTED","ACKNOWLEDGED","REVIEW_REQUIRED","REJECTED","COMPLETED"]|None=None, direction:Literal["SENT","RECEIVED"]|None=None, vasp_identifier:str|None=Query(default=None,max_length=80), sending_vasp_identifier:str|None=Query(default=None,max_length=80), receiving_vasp_identifier:str|None=Query(default=None,max_length=80), asset:str|None=Query(default=None,max_length=16), risk_band:Literal["LOW","MEDIUM","HIGH","CRITICAL"]|None=None, created_from:date|None=None, created_to:date|None=None, sort_by:Literal["created_at","amount","status","transaction_reference","risk_score"]="created_at", sort_order:Literal["asc","desc"]="desc", limit:int=Query(default=100,ge=1,le=100), offset:int=Query(default=0,ge=0), db:Session=Depends(get_db),user=Depends(current_user)):
    sender=aliased(m.VASP); receiver=aliased(m.VASP)
    q=db.query(m.ComplianceRequest).join(sender,m.ComplianceRequest.sending_vasp_id==sender.id).join(receiver,m.ComplianceRequest.receiving_vasp_id==receiver.id)
    if user.role.name!="ADMIN":
        if not user.vasp_id: raise HTTPException(403,"User must be associated with a VASP")
        if direction=="SENT": q=q.filter(m.ComplianceRequest.sending_vasp_id==user.vasp_id)
        elif direction=="RECEIVED": q=q.filter(m.ComplianceRequest.receiving_vasp_id==user.vasp_id)
        else: q=q.filter(or_(m.ComplianceRequest.sending_vasp_id==user.vasp_id,m.ComplianceRequest.receiving_vasp_id==user.vasp_id))
    elif direction:
        if not vasp_identifier: raise HTTPException(422,"Administrator direction filters require vasp_identifier")
        selected_vasp=db.query(m.VASP).filter_by(identifier=vasp_identifier).first()
        if not selected_vasp: raise HTTPException(404,"VASP not found")
        column=m.ComplianceRequest.sending_vasp_id if direction=="SENT" else m.ComplianceRequest.receiving_vasp_id
        q=q.filter(column==selected_vasp.id)
    if status: q=q.filter(m.ComplianceRequest.status==status)
    if sending_vasp_identifier: q=q.filter(sender.identifier==sending_vasp_identifier.strip().upper())
    if receiving_vasp_identifier: q=q.filter(receiver.identifier==receiving_vasp_identifier.strip().upper())
    if asset: q=q.filter(m.ComplianceRequest.asset==asset.strip().upper())
    if created_from and created_to and created_from>created_to: raise HTTPException(422,"created_from must be on or before created_to")
    if created_from: q=q.filter(m.ComplianceRequest.created_at>=datetime.combine(created_from,time.min,tzinfo=timezone.utc))
    if created_to: q=q.filter(m.ComplianceRequest.created_at<datetime.combine(created_to+timedelta(days=1),time.min,tzinfo=timezone.utc))
    score_query=db.query(func.max(m.RiskAssessment.score)).filter(m.RiskAssessment.request_id==m.ComplianceRequest.request_id).correlate(m.ComplianceRequest).scalar_subquery()
    if risk_band:
        bounds={"LOW":(0,24),"MEDIUM":(25,54),"HIGH":(55,79),"CRITICAL":(80,100)}[risk_band]
        q=q.filter(score_query>=bounds[0],score_query<=bounds[1])
    if search:
        term=f"%{search.strip()}%"
        q=q.filter(or_(m.ComplianceRequest.request_id.ilike(term),m.ComplianceRequest.transaction_reference.ilike(term),m.ComplianceRequest.asset.ilike(term),m.ComplianceRequest.status.ilike(term),sender.identifier.ilike(term),sender.name.ilike(term),receiver.identifier.ilike(term),receiver.name.ilike(term)))
    total=q.count()
    sort_column={"created_at":m.ComplianceRequest.created_at,"amount":m.ComplianceRequest.amount,"status":m.ComplianceRequest.status,"transaction_reference":m.ComplianceRequest.transaction_reference,"risk_score":score_query}[sort_by]
    ordering=sort_column.asc() if sort_order=="asc" else sort_column.desc()
    rows=q.order_by(ordering,m.ComplianceRequest.created_at.desc(),m.ComplianceRequest.request_id.asc()).offset(offset).limit(limit).all()
    scores={request_id:score for request_id,score in db.query(m.RiskAssessment.request_id,func.max(m.RiskAssessment.score)).filter(m.RiskAssessment.request_id.in_([item.request_id for item in rows])).group_by(m.RiskAssessment.request_id).all()} if rows else {}
    response.headers["X-Total-Count"]=str(total); response.headers["X-Limit"]=str(limit); response.headers["X-Offset"]=str(offset)
    return [{**serialize_request(item,"SENT" if item.sending_vasp_id==user.vasp_id else "RECEIVED" if item.receiving_vasp_id==user.vasp_id else "ALL"),"risk_score":scores.get(item.request_id)} for item in rows]

@app.get("/api/v1/compliance/inbox")
def incoming_requests(response:Response, search:str|None=Query(default=None,max_length=120), status:Literal["TRANSMITTED","REVIEW_REQUIRED"]|None=None, limit:int=Query(default=100,ge=1,le=100), offset:int=Query(default=0,ge=0), db:Session=Depends(get_db),user=Depends(current_user)):
    if user.role.name!="VASP" or not user.vasp_id: raise HTTPException(403,"An assigned VASP member is required")
    sender=aliased(m.VASP)
    q=db.query(m.ComplianceRequest).join(sender,m.ComplianceRequest.sending_vasp_id==sender.id).filter(m.ComplianceRequest.receiving_vasp_id==user.vasp_id)
    q=q.filter(m.ComplianceRequest.status==status) if status else q.filter(m.ComplianceRequest.status.in_(["TRANSMITTED","REVIEW_REQUIRED"]))
    if search:
        term=f"%{search.strip()}%"
        q=q.filter(or_(m.ComplianceRequest.request_id.ilike(term),m.ComplianceRequest.transaction_reference.ilike(term),m.ComplianceRequest.asset.ilike(term),sender.identifier.ilike(term),sender.name.ilike(term)))
    total=q.count(); rows=q.order_by(m.ComplianceRequest.created_at.desc()).offset(offset).limit(limit).all()
    response.headers["X-Total-Count"]=str(total); response.headers["X-Limit"]=str(limit); response.headers["X-Offset"]=str(offset)
    return [serialize_request(item,"RECEIVED") for item in rows]

@app.get("/api/v1/compliance/requests/{request_id}")
def get_request(request_id:str,db:Session=Depends(get_db),user=Depends(current_user)):
    r=find_request(db,request_id)
    if user.role.name!="ADMIN" and user.vasp_id not in (r.sending_vasp_id,r.receiving_vasp_id): raise HTTPException(403,"Request access is restricted")
    risk=db.query(m.RiskAssessment).filter_by(request_id=request_id).order_by(m.RiskAssessment.created_at.desc()).first()
    findings=db.query(m.ComplianceFinding).filter_by(request_id=request_id).order_by(m.ComplianceFinding.created_at,m.ComplianceFinding.id).all()
    serialized_findings=[serialize_finding(item,r) for item in findings]
    for item in serialized_findings: item["risk_score"]=risk.score if risk else None
    return {**serialize_request(r,"SENT" if user.vasp_id==r.sending_vasp_id else "RECEIVED" if user.vasp_id==r.receiving_vasp_id else "ALL"),"is_sender":user.vasp_id==r.sending_vasp_id,"is_receiver":user.role.name=="VASP" and user.vasp_id==r.receiving_vasp_id,"standardization_version":STANDARDIZATION_VERSION,"risk":{"score":risk.score,"indicators":risk.indicators,"disposition":risk.disposition} if risk else None,"findings":serialized_findings,"history":[{"from":h.from_status,"to":h.to_status,"note":h.note,"at":utc_datetime(h.created_at),"actor_id":h.actor_id} for h in db.query(m.StatusHistory).filter_by(request_id=request_id).order_by(m.StatusHistory.created_at,m.StatusHistory.id).all()]}

@app.get("/api/v1/compliance/findings")
def list_compliance_findings(response:Response, search:str|None=Query(default=None,max_length=120), finding_type:str|None=Query(default=None,max_length=48), severity:Literal["LOW","MEDIUM","HIGH","CRITICAL"]|None=None, resolution_state:Literal["OPEN","RESOLVED"]|None=None, limit:int=Query(default=50,ge=1,le=100), offset:int=Query(default=0,ge=0), db:Session=Depends(get_db),user=Depends(current_user)):
    q=db.query(m.ComplianceFinding).join(m.ComplianceRequest,m.ComplianceFinding.request_id==m.ComplianceRequest.request_id)
    if user.role.name!="ADMIN":
        if not user.vasp_id: raise HTTPException(403,"User must be associated with a VASP")
        q=q.filter(or_(m.ComplianceRequest.sending_vasp_id==user.vasp_id,m.ComplianceRequest.receiving_vasp_id==user.vasp_id))
    if severity: q=q.filter(m.ComplianceFinding.severity==severity)
    if resolution_state: q=q.filter(m.ComplianceFinding.resolution_state==resolution_state)
    if finding_type: q=q.filter(m.ComplianceFinding.finding_type==finding_type.strip().upper())
    if search:
        term=f"%{search.strip()}%"
        q=q.filter(or_(m.ComplianceFinding.finding_type.ilike(term),m.ComplianceFinding.title.ilike(term),m.ComplianceFinding.reason.ilike(term),m.ComplianceRequest.request_id.ilike(term),m.ComplianceRequest.transaction_reference.ilike(term)))
    total=q.count(); findings=q.order_by(m.ComplianceFinding.created_at.desc(),m.ComplianceFinding.id.desc()).offset(offset).limit(limit).all()
    risk_scores={request_id:score for request_id,score in db.query(m.RiskAssessment.request_id,m.RiskAssessment.score).filter(m.RiskAssessment.request_id.in_([item.request_id for item in findings])).all()} if findings else {}
    response.headers["X-Total-Count"]=str(total); response.headers["X-Limit"]=str(limit); response.headers["X-Offset"]=str(offset)
    output=[]
    for item in findings:
        request=db.query(m.ComplianceRequest).filter_by(request_id=item.request_id).one()
        serialized=serialize_finding(item,request); serialized["risk_score"]=risk_scores.get(item.request_id); output.append(serialized)
    return output

@app.patch("/api/v1/compliance/findings/{finding_id}/resolution")
def resolve_compliance_finding(finding_id:int,body:FindingResolution,db:Session=Depends(get_db),user=Depends(require_admin)):
    finding=db.get(m.ComplianceFinding,finding_id)
    if not finding: raise HTTPException(404,"Compliance finding not found")
    if finding.resolution_state!="OPEN": raise HTTPException(409,"Compliance finding is already resolved")
    finding.resolution_state="RESOLVED"; finding.resolution_note=body.note; finding.resolved_by=user.id; finding.resolved_at=datetime.now(timezone.utc)
    log_event(db,"COMPLIANCE_FINDING_RESOLVED","compliance_finding",finding.id,user.id,None,{"request_id":finding.request_id,"finding_type":finding.finding_type})
    db.commit()
    return serialize_finding(finding)

@app.get("/api/v1/compliance/requests/{request_id}/payload")
def receive_payload(request_id:str,db:Session=Depends(get_db),user=Depends(current_user)):
    r=find_request(db,request_id)
    if user.role.name!="VASP" or user.vasp_id!=r.receiving_vasp_id: raise HTTPException(403,"Only the receiving VASP can read this payload")
    message=db.query(m.ExchangeMessage).filter_by(request_id=request_id,receiver_vasp_id=user.vasp_id,message_type="COMPLIANCE_REQUEST").order_by(m.ExchangeMessage.created_at.desc()).first()
    if not message: raise HTTPException(404,"Delivered payload not found")
    envelope=verify_stored_message(message)
    log_event(db,"IDENTITY_PAYLOAD_ACCESSED","compliance_request",request_id,user.id,user.vasp_id,{"access":"AUTHORIZED_RECEIVER"}); db.commit()
    return envelope

@app.post("/api/v1/compliance/requests/{request_id}/decision")
def receiver_decision(request_id:str,body:RequestDecision,db:Session=Depends(get_db),user=Depends(current_user)):
    if user.role.name!="VASP" or not user.vasp_id: raise HTTPException(403,"An assigned receiving-VASP member is required")
    r=find_request(db,request_id)
    if r.receiving_vasp_id!=user.vasp_id: raise HTTPException(403,"Only the receiving VASP can decide this request")
    if r.status==body.status: return {"request_id":r.request_id,"status":r.status,"idempotent_replay":True}
    record_status(db,r,body.status,user.id,body.note or "Receiving VASP acknowledged receipt")
    if body.status=="ACKNOWLEDGED":
        message=db.query(m.ExchangeMessage).filter_by(request_id=request_id,receiver_vasp_id=user.vasp_id).order_by(m.ExchangeMessage.created_at.desc()).first()
        if message: message.acknowledged_at=datetime.now(timezone.utc)
    log_event(db,"RECEIVER_DECISION_"+body.status,"compliance_request",request_id,user.id,user.vasp_id,{"status":body.status,"note_recorded":bool(body.note)})
    db.commit()
    return {"request_id":r.request_id,"status":r.status,"idempotent_replay":False}

@app.patch("/api/v1/compliance/requests/{request_id}/status")
def update_status(request_id:str,body:StatusUpdate,db:Session=Depends(get_db),user=Depends(require_admin)):
    r=find_request(db,request_id)
    record_status(db,r,body.status,user.id,body.note); log_event(db,"COMPLIANCE_STATUS_CHANGED","compliance_request",request_id,user.id,r.sending_vasp_id); db.commit(); return {"request_id":request_id,"status":r.status}

def activity_series(db:Session,user,period:str):
    """Aggregate persisted status events into a UI-friendly timeline, without estimating balances."""
    now=datetime.now(timezone.utc)
    mode="hour" if period=="24h" else "day" if period in {"7d","30d"} else "month"
    history=db.query(m.StatusHistory).join(m.ComplianceRequest,m.StatusHistory.request_id==m.ComplianceRequest.request_id)
    if user.role.name!="ADMIN":
        history=history.filter(or_(m.ComplianceRequest.sending_vasp_id==user.vasp_id,m.ComplianceRequest.receiving_vasp_id==user.vasp_id)) if user.vasp_id else history.filter(False)
    if period=="24h":
        start=now.replace(minute=0,second=0,microsecond=0)-timedelta(hours=23)
    elif period=="7d":
        start=datetime.combine(now.date()-timedelta(days=6),time.min,tzinfo=timezone.utc)
    elif period=="30d":
        start=datetime.combine(now.date()-timedelta(days=29),time.min,tzinfo=timezone.utc)
    else:
        earliest=history.with_entities(func.min(m.StatusHistory.created_at)).scalar()
        if earliest is not None and earliest.tzinfo is None: earliest=earliest.replace(tzinfo=timezone.utc)
        earliest=earliest or now
        start=datetime(earliest.year,earliest.month,1,tzinfo=timezone.utc)
    if period!="all": history=history.filter(m.StatusHistory.created_at>=start)
    dialect=db.get_bind().dialect.name
    if dialect=="sqlite":
        format_string={"hour":"%Y-%m-%d %H:00:00","day":"%Y-%m-%d","month":"%Y-%m-01"}[mode]
        bucket=func.strftime(format_string,m.StatusHistory.created_at)
    else:
        bucket=func.date_trunc(mode,m.StatusHistory.created_at)
    grouped=history.with_entities(bucket.label("bucket"),func.sum(case((m.StatusHistory.to_status=="INITIATED",1),else_=0)).label("started"),func.sum(case((m.StatusHistory.to_status=="COMPLETED",1),else_=0)).label("completed"),func.sum(case((m.StatusHistory.to_status=="REJECTED",1),else_=0)).label("rejected")).group_by(bucket).all()
    if mode=="hour": slots=[start+timedelta(hours=i) for i in range(24)]; fmt="%Y-%m-%d %H:00:00"; label_fmt="%b %d · %H:00"
    elif mode=="day":
        days=7 if period=="7d" else 30
        slots=[start+timedelta(days=i) for i in range(days)]; fmt="%Y-%m-%d"; label_fmt="%b %d"
    else:
        slots=[]; cursor=start
        while cursor.year<now.year or (cursor.year==now.year and cursor.month<=now.month):
            slots.append(cursor); cursor=datetime(cursor.year+1,1,1,tzinfo=timezone.utc) if cursor.month==12 else datetime(cursor.year,cursor.month+1,1,tzinfo=timezone.utc)
        fmt="%Y-%m-01"; label_fmt="%b %Y"
    values={}
    for key,started,completed,rejected in grouped:
        if isinstance(key,datetime): normalized=key.astimezone(timezone.utc) if key.tzinfo else key.replace(tzinfo=timezone.utc)
        elif isinstance(key,date): normalized=datetime.combine(key,time.min,tzinfo=timezone.utc)
        else:
            try: normalized=datetime.strptime(str(key)[:19] if mode=="hour" else str(key)[:10],fmt if mode!="hour" else "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
            except (TypeError,ValueError): continue
        values[normalized.strftime(fmt)]={"started":int(started or 0),"completed":int(completed or 0),"rejected":int(rejected or 0)}
    points=[]
    for slot in slots:
        key=slot.strftime(fmt); counts=values.get(key,{"started":0,"completed":0,"rejected":0})
        points.append({"bucket":key,"label":slot.strftime(label_fmt),**counts})
    return {"period":period,"bucket":mode,"points":points}

@app.get("/api/v1/analytics")
def analytics(period:Literal["24h","7d","30d","all"]="7d",db:Session=Depends(get_db),user=Depends(current_user)):
    total=db.query(m.ComplianceRequest)
    if user.role.name!="ADMIN": total=total.filter(or_(m.ComplianceRequest.sending_vasp_id==user.vasp_id,m.ComplianceRequest.receiving_vasp_id==user.vasp_id)) if user.vasp_id else total.filter(False)
    statuses={s:int(total.filter_by(status=s).count()) for s in ("INITIATED","VALIDATING","TRANSMITTED","ACKNOWLEDGED","REVIEW_REQUIRED","REJECTED","COMPLETED")}
    vq=db.query(m.VASP) if user.role.name=="ADMIN" else db.query(m.VASP).filter_by(id=user.vasp_id) if user.vasp_id else db.query(m.VASP).filter(False)
    recent_q=db.query(m.AuditLog,m.VASP.identifier,m.VASP.name).outerjoin(m.VASP,m.AuditLog.vasp_id==m.VASP.id)
    if user.role.name!="ADMIN": recent_q=recent_q.filter(m.AuditLog.vasp_id==user.vasp_id) if user.vasp_id else recent_q.filter(False)
    recent_records=recent_q.order_by(m.AuditLog.created_at.desc(),m.AuditLog.id.desc()).limit(10).all()
    recent_request_ids=[event.resource_id for event,_,_ in recent_records if event.resource_type=="compliance_request" and event.resource_id]
    recent_requests={row.request_id:row for row in total.filter(m.ComplianceRequest.request_id.in_(recent_request_ids)).all()} if recent_request_ids else {}
    recent=[]
    for event,vasp_identifier,vasp_name in recent_records:
        item={"action":event.action,"resource_type":event.resource_type,"resource_id":event.resource_id,"actor_id":event.actor_id,"at":utc_datetime(event.created_at),"vasp_identifier":vasp_identifier,"vasp_name":vasp_name}
        request=recent_requests.get(event.resource_id)
        if request:
            item.update({"transaction_reference":request.transaction_reference,"request_status":request.status,"sending_vasp":request.sending_vasp.name,"receiving_vasp":request.receiving_vasp.name})
        recent.append(item)
    findings_q=db.query(m.ComplianceFinding).join(m.ComplianceRequest,m.ComplianceFinding.request_id==m.ComplianceRequest.request_id)
    if user.role.name!="ADMIN": findings_q=findings_q.filter(or_(m.ComplianceRequest.sending_vasp_id==user.vasp_id,m.ComplianceRequest.receiving_vasp_id==user.vasp_id)) if user.vasp_id else findings_q.filter(False)
    finding_statistics={severity:findings_q.filter(m.ComplianceFinding.severity==severity).count() for severity in ("LOW","MEDIUM","HIGH","CRITICAL")}
    finding_type_statistics={}
    for finding_type,severity,count in findings_q.with_entities(m.ComplianceFinding.finding_type,m.ComplianceFinding.severity,func.count(m.ComplianceFinding.id)).group_by(m.ComplianceFinding.finding_type,m.ComplianceFinding.severity).all():
        finding_type_statistics.setdefault(finding_type,{})[severity]=int(count)
    risk_q=db.query(m.RiskAssessment).join(m.ComplianceRequest,m.RiskAssessment.request_id==m.ComplianceRequest.request_id)
    if user.role.name!="ADMIN": risk_q=risk_q.filter(or_(m.ComplianceRequest.sending_vasp_id==user.vasp_id,m.ComplianceRequest.receiving_vasp_id==user.vasp_id)) if user.vasp_id else risk_q.filter(False)
    risk_statistics={"LOW":risk_q.filter(m.RiskAssessment.score<25).count(),"MEDIUM":risk_q.filter(m.RiskAssessment.score>=25,m.RiskAssessment.score<55).count(),"HIGH":risk_q.filter(m.RiskAssessment.score>=55,m.RiskAssessment.score<80).count(),"CRITICAL":risk_q.filter(m.RiskAssessment.score>=80).count()}
    maximum_risk_score=risk_q.with_entities(func.max(m.RiskAssessment.score)).scalar()
    return {"period":period,"total_vasps":vq.count(),"active_vasps":vq.filter_by(status="ACTIVE").count(),"total_requests":total.count(),"completed":statuses["COMPLETED"],"pending":sum(statuses[s] for s in ("INITIATED","VALIDATING","TRANSMITTED","ACKNOWLEDGED","REVIEW_REQUIRED")),"rejected":statuses["REJECTED"],"review_required":statuses["REVIEW_REQUIRED"],"open_findings":findings_q.filter(m.ComplianceFinding.resolution_state=="OPEN").count(),"resolved_findings":findings_q.filter(m.ComplianceFinding.resolution_state=="RESOLVED").count(),"status_statistics":statuses,"finding_statistics":finding_statistics,"finding_type_statistics":finding_type_statistics,"risk_statistics":risk_statistics,"risk_assessment_count":sum(risk_statistics.values()),"maximum_risk_score":maximum_risk_score,"activity_series":activity_series(db,user,period),"recent_activities":recent}

@app.get("/api/v1/audit")
def audit(response:Response,search:str|None=Query(default=None,max_length=120),action:str|None=Query(default=None,max_length=80),resource_type:str|None=Query(default=None,max_length=40),limit:int=Query(default=50,ge=1,le=100),offset:int=Query(default=0,ge=0),db:Session=Depends(get_db),user=Depends(require_admin)):
    q=db.query(m.AuditLog,m.User.email,m.VASP.identifier).outerjoin(m.User,m.AuditLog.actor_id==m.User.id).outerjoin(m.VASP,m.AuditLog.vasp_id==m.VASP.id)
    if action: q=q.filter(m.AuditLog.action==action.strip().upper())
    if resource_type: q=q.filter(m.AuditLog.resource_type==resource_type.strip().lower())
    if search:
        term=f"%{search.strip()}%"
        q=q.filter(or_(m.AuditLog.action.ilike(term),m.AuditLog.resource_type.ilike(term),m.AuditLog.resource_id.ilike(term),m.User.email.ilike(term),m.VASP.identifier.ilike(term)))
    total=q.count(); rows=q.order_by(m.AuditLog.created_at.desc(),m.AuditLog.id.desc()).offset(offset).limit(limit).all()
    response.headers["X-Total-Count"]=str(total); response.headers["X-Limit"]=str(limit); response.headers["X-Offset"]=str(offset)
    return [{"id":event.id,"action":event.action,"resource_type":event.resource_type,"resource_id":event.resource_id,"actor_id":event.actor_id,"actor_email":actor_email,"vasp_id":event.vasp_id,"vasp_identifier":vasp_identifier,"result":(event.details or {}).get("result","SUCCESS"),"at":utc_datetime(event.created_at)} for event,actor_email,vasp_identifier in rows]

@app.get("/api/v1/audit/{event_id}")
def audit_detail(event_id:int,db:Session=Depends(get_db),user=Depends(require_admin)):
    row=db.query(m.AuditLog,m.User.email,m.VASP.identifier).outerjoin(m.User,m.AuditLog.actor_id==m.User.id).outerjoin(m.VASP,m.AuditLog.vasp_id==m.VASP.id).filter(m.AuditLog.id==event_id).first()
    if not row: raise HTTPException(404,"Audit event not found")
    event,actor_email,vasp_identifier=row
    return {"id":event.id,"action":event.action,"resource_type":event.resource_type,"resource_id":event.resource_id,"actor_id":event.actor_id,"actor_email":actor_email,"vasp_id":event.vasp_id,"vasp_identifier":vasp_identifier,"result":(event.details or {}).get("result","SUCCESS"),"details":event.details or {},"at":utc_datetime(event.created_at)}
