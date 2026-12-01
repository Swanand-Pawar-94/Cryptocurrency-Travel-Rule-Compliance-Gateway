from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import String, Boolean, DateTime, ForeignKey, JSON, Index, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .db import Base, ExactDecimal

def now(): return datetime.now(timezone.utc)

class Role(Base):
    __tablename__ = "roles"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(40), unique=True)

class VASP(Base):
    __tablename__ = "vasps"
    id: Mapped[int] = mapped_column(primary_key=True)
    identifier: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    jurisdiction: Mapped[str] = mapped_column(String(2), default="US")
    status: Mapped[str] = mapped_column(String(24), default="PENDING", index=True)
    endpoint: Mapped[str | None] = mapped_column(String(400), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    credentials: Mapped[list["VaspCredential"]] = relationship(back_populates="vasp", cascade="all, delete-orphan")

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    # Nullable for users created before mobile numbers became part of registration.
    mobile_number: Mapped[str | None] = mapped_column(String(16), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"))
    vasp_id: Mapped[int | None] = mapped_column(ForeignKey("vasps.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    role: Mapped[Role] = relationship()
    vasp: Mapped[VASP | None] = relationship()

class VaspCredential(Base):
    __tablename__ = "vasp_credentials"
    id: Mapped[int] = mapped_column(primary_key=True)
    vasp_id: Mapped[int] = mapped_column(ForeignKey("vasps.id", ondelete="CASCADE"), index=True)
    key_hash: Mapped[str] = mapped_column(String(64), unique=True)
    label: Mapped[str] = mapped_column(String(80))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    vasp: Mapped[VASP] = relationship(back_populates="credentials")

class ComplianceRequest(Base):
    __tablename__ = "compliance_requests"
    __table_args__ = (
        Index("ix_requests_status_created", "status", "created_at"),
        Index("ix_requests_sender_status_created", "sending_vasp_id", "status", "created_at"),
        Index("ix_requests_receiver_status_created", "receiving_vasp_id", "status", "created_at"),
        Index("uq_requests_sender_transaction_reference", "sending_vasp_id", "transaction_reference", unique=True),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[str] = mapped_column(String(36), unique=True, index=True)
    idempotency_key: Mapped[str | None] = mapped_column(String(128), unique=True, nullable=True)
    idempotency_digest: Mapped[str | None] = mapped_column(String(64), nullable=True)
    sending_vasp_id: Mapped[int] = mapped_column(ForeignKey("vasps.id"))
    receiving_vasp_id: Mapped[int] = mapped_column(ForeignKey("vasps.id"))
    asset: Mapped[str] = mapped_column(String(16))
    network: Mapped[str] = mapped_column(String(32), default="UNSPECIFIED", server_default="UNSPECIFIED")
    amount: Mapped[Decimal] = mapped_column("amount_exact", ExactDecimal(), nullable=False, server_default="0")
    # Dual-write the retained legacy column while older databases still require it.
    legacy_amount: Mapped[Decimal] = mapped_column("amount", ExactDecimal(), nullable=False, default=Decimal("0"))
    # Ciphertext only. Retained column name for compatibility with the first migration.
    wallet_address: Mapped[str] = mapped_column(String(1024))
    transaction_reference: Mapped[str] = mapped_column(String(128), index=True)
    status: Mapped[str] = mapped_column(String(32), default="INITIATED", index=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    sending_vasp: Mapped["VASP"] = relationship(foreign_keys=[sending_vasp_id])
    receiving_vasp: Mapped["VASP"] = relationship(foreign_keys=[receiving_vasp_id])
    originator: Mapped["Identity"] = relationship(foreign_keys="Identity.origin_request_id", cascade="all, delete-orphan", uselist=False)
    beneficiary: Mapped["Identity"] = relationship(foreign_keys="Identity.beneficiary_request_id", cascade="all, delete-orphan", uselist=False)

class Identity(Base):
    __tablename__ = "identity_information"
    id: Mapped[int] = mapped_column(primary_key=True)
    origin_request_id: Mapped[int | None] = mapped_column(ForeignKey("compliance_requests.id", ondelete="CASCADE"), unique=True)
    beneficiary_request_id: Mapped[int | None] = mapped_column(ForeignKey("compliance_requests.id", ondelete="CASCADE"), unique=True)
    person_type: Mapped[str] = mapped_column(String(24))
    data: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class ExchangeMessage(Base):
    __tablename__ = "exchange_messages"
    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[str] = mapped_column(ForeignKey("compliance_requests.request_id", ondelete="CASCADE"), index=True)
    sender_vasp_id: Mapped[int] = mapped_column(ForeignKey("vasps.id"))
    receiver_vasp_id: Mapped[int] = mapped_column(ForeignKey("vasps.id"))
    message_type: Mapped[str] = mapped_column(String(32))
    payload: Mapped[dict] = mapped_column(JSON)
    signature: Mapped[str] = mapped_column(String(128))
    integrity_hash: Mapped[str] = mapped_column(String(64))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class StatusHistory(Base):
    __tablename__ = "compliance_status_history"
    __table_args__ = (Index("ix_status_history_request_created", "request_id", "created_at"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[str] = mapped_column(ForeignKey("compliance_requests.request_id", ondelete="CASCADE"), index=True)
    from_status: Mapped[str | None] = mapped_column(String(32))
    to_status: Mapped[str] = mapped_column(String(32))
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    note: Mapped[str | None] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    vasp_id: Mapped[int | None] = mapped_column(ForeignKey("vasps.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(80), index=True)
    resource_type: Mapped[str] = mapped_column(String(40))
    resource_id: Mapped[str | None] = mapped_column(String(80))
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[str] = mapped_column(ForeignKey("compliance_requests.request_id", ondelete="CASCADE"), index=True)
    score: Mapped[int] = mapped_column(default=0)
    indicators: Mapped[list] = mapped_column(JSON, default=list)
    disposition: Mapped[str] = mapped_column(String(32), default="CLEAR")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class ComplianceFinding(Base):
    __tablename__ = "compliance_findings"
    __table_args__ = (
        CheckConstraint("severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')", name="ck_compliance_findings_severity"),
        CheckConstraint("resolution_state IN ('OPEN', 'RESOLVED')", name="ck_compliance_findings_resolution_state"),
        Index("ix_findings_state_severity_created", "resolution_state", "severity", "created_at"),
        Index("ix_findings_request_state", "request_id", "resolution_state"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[str] = mapped_column(ForeignKey("compliance_requests.request_id", ondelete="CASCADE"), index=True)
    finding_type: Mapped[str] = mapped_column(String(48), index=True)
    severity: Mapped[str] = mapped_column(String(16), index=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(500))
    reason: Mapped[str] = mapped_column(String(500))
    resolution_state: Mapped[str] = mapped_column(String(16), default="OPEN", index=True)
    resolution_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    resolved_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
