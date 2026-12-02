"""SQLAlchemy tables for off-chain accounts and payroll history.

The chain remains the audit layer, but accounts, employee records, and
computed payroll snapshots need persistence before a custody/network design is
finalized. Wallet addresses are optional so employer-created employees can be
paid later under whichever custody model the adviser approves.
"""

from __future__ import annotations

from datetime import date, datetime, timezone

from extensions import db

ROLE_EMPLOYER = "employer"
ROLE_WORKER = "worker"
ROLE_ADMIN = "admin"
ROLE_DOLE = "dole"
ROLE_BARANGAY = "barangay"

PUBLIC_ROLES = (ROLE_EMPLOYER, ROLE_WORKER)
ALL_ROLES = (ROLE_EMPLOYER, ROLE_WORKER, ROLE_ADMIN, ROLE_DOLE, ROLE_BARANGAY)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, index=True)
    display_name = db.Column(db.String(120), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    employer_profile = db.relationship(
        "EmployerProfile",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    employee_profile = db.relationship(
        "EmployeeProfile",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    wallet_association = db.relationship(
        "WalletAssociation",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "email": self.email,
            "role": self.role,
            "display_name": self.display_name,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class EmployerProfile(db.Model):
    __tablename__ = "employer_profiles"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False
    )
    region = db.Column(db.String(10), nullable=False, default="NCR")
    area_class = db.Column(db.String(10), nullable=False, default="cities")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    user = db.relationship("User", back_populates="employer_profile")
    employees = db.relationship(
        "EmployeeProfile", back_populates="employer", cascade="all, delete-orphan"
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "region": self.region,
            "area_class": self.area_class,
        }


class WalletAssociation(db.Model):
    """Public address linked to one PayChain account.

    No private key, recovery phrase, keystore, or password is stored here. The
    address is unique so one internal wallet cannot silently be claimed by two
    accounts.
    """

    __tablename__ = "wallet_associations"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False
    )
    address = db.Column(db.String(42), unique=True, nullable=False, index=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(
        db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    user = db.relationship("User", back_populates="wallet_association")

    def to_dict(self) -> dict:
        return {
            "address": self.address,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class EmployeeProfile(db.Model):
    __tablename__ = "employee_profiles"

    id = db.Column(db.Integer, primary_key=True)
    employer_id = db.Column(
        db.Integer, db.ForeignKey("employer_profiles.id"), nullable=False, index=True
    )
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), unique=True, nullable=True
    )
    employee_code = db.Column(db.String(16), unique=True, nullable=False, index=True)
    display_name = db.Column(db.String(120), nullable=False)
    region = db.Column(db.String(10), nullable=False, default="NCR")
    area_class = db.Column(db.String(10), nullable=False, default="cities")
    monthly_wage = db.Column(db.Float, nullable=False)
    employment_status = db.Column(db.String(10), nullable=False, default="live_out")
    wallet_address = db.Column(db.String(42), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    employer = db.relationship("EmployerProfile", back_populates="employees")
    user = db.relationship("User", back_populates="employee_profile")
    payroll_runs = db.relationship(
        "PayrollRun", back_populates="employee", cascade="all, delete-orphan"
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "employee_code": self.employee_code,
            "display_name": self.display_name,
            "region": self.region,
            "area_class": self.area_class,
            "monthly_wage": self.monthly_wage,
            "employment_status": self.employment_status,
            "wallet_address": self.wallet_address,
            "linked_user_id": self.user_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class PayrollRun(db.Model):
    __tablename__ = "payroll_runs"

    id = db.Column(db.Integer, primary_key=True)
    employer_id = db.Column(
        db.Integer, db.ForeignKey("employer_profiles.id"), nullable=False, index=True
    )
    employee_id = db.Column(
        db.Integer, db.ForeignKey("employee_profiles.id"), nullable=False, index=True
    )
    period_start = db.Column(db.Date, nullable=False)
    period_end = db.Column(db.Date, nullable=False)
    days_in_period = db.Column(db.Integer, nullable=False, default=26)
    hours_per_day = db.Column(db.Float, nullable=False, default=8.0)
    monthly_wage = db.Column(db.Float, nullable=False)
    net_salary = db.Column(db.Float, nullable=False)
    employee_deductions = db.Column(db.Float, nullable=False)
    employer_contributions = db.Column(db.Float, nullable=False)
    decision = db.Column(db.String(20), nullable=False)
    gate_reason = db.Column(db.String(60), nullable=False)
    status = db.Column(db.String(30), nullable=False)
    anomaly_probability = db.Column(db.Float, nullable=True)
    snapshot = db.Column(db.JSON, nullable=False)
    remittances = db.Column(db.JSON, nullable=False, default=dict)
    submitted_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    employee = db.relationship("EmployeeProfile", back_populates="payroll_runs")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "employee_id": self.employee_id,
            "period_start": self.period_start.isoformat(),
            "period_end": self.period_end.isoformat(),
            "days_in_period": self.days_in_period,
            "hours_per_day": self.hours_per_day,
            "monthly_wage": self.monthly_wage,
            "net_salary": self.net_salary,
            "employee_deductions": self.employee_deductions,
            "employer_contributions": self.employer_contributions,
            "decision": self.decision,
            "gate_reason": self.gate_reason,
            "status": self.status,
            "anomaly_probability": self.anomaly_probability,
            "snapshot": self.snapshot,
            "remittances": self.remittances,
            "submitted_at": self.submitted_at.isoformat()
            if self.submitted_at
            else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id = db.Column(db.Integer, primary_key=True)
    actor_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    action = db.Column(db.String(60), nullable=False)
    entity_type = db.Column(db.String(40), nullable=False)
    entity_id = db.Column(db.Integer, nullable=True)
    detail = db.Column(db.JSON, nullable=False, default=dict)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)


def parse_date(value: str | date | None) -> date | None:
    if value is None:
        return None
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value))
