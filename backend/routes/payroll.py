"""Employer employee records and persisted payroll runs.

A payroll run stores the exact salary computation, R1-R8 result, and Naive
Bayes result that produced its decision. A PASS means the off-chain gate
passed; it does not mean funds moved. On-chain escrow release is a separate
step that is still blocked on the adviser's network and custody decisions.
"""

from __future__ import annotations

import secrets
from datetime import date, datetime, timedelta, timezone

from flask import Blueprint, jsonify, request

from extensions import db
from models.tables import (
    ROLE_ADMIN,
    ROLE_BARANGAY,
    ROLE_DOLE,
    ROLE_EMPLOYER,
    ROLE_WORKER,
    AuditLog,
    EmployeeProfile,
    PayrollRun,
    User,
)
from routes.auth import get_current_user, role_required
from services.ml_service import ml_service
from services.rule_engine import (
    combine_gate,
    compute_salary,
    evaluate_payroll_submission,
    normalize_region,
)
from services.serialization import json_safe
from services.wallet import normalize_wallet_address

payroll_bp = Blueprint("payroll", __name__)

AREA_CLASSES = {"cities", "other"}
EMPLOYMENT_STATUSES = {"live_in", "live_out"}
READ_ONLY_ROLES = (ROLE_ADMIN, ROLE_DOLE, ROLE_BARANGAY)
MAX_DAYS = 31
MAX_HOURS_PER_DAY = 24.0


def _generate_employee_code() -> str:
    for _ in range(20):
        code = secrets.token_hex(4).upper()
        if EmployeeProfile.query.filter_by(employee_code=code).first() is None:
            return code
    raise RuntimeError("Unable to generate a unique employee code.")


def _area_class(value: object) -> str:
    area = str(value or "cities").strip().lower()
    if area not in AREA_CLASSES:
        raise ValueError("area_class must be 'cities' or 'other'.")
    return area


def _employment_status(value: object) -> str:
    status = str(value or "live_out").strip().lower()
    if status not in EMPLOYMENT_STATUSES:
        raise ValueError("employment_status must be 'live_in' or 'live_out'.")
    return status


def _positive_float(value: object, field: str) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field} must be a number.") from exc
    if number <= 0:
        raise ValueError(f"{field} must be greater than zero.")
    return number


def _bounded_int(value: object, field: str, minimum: int, maximum: int) -> int:
    try:
        number = int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field} must be an integer.") from exc
    if number < minimum or number > maximum:
        raise ValueError(f"{field} must be between {minimum} and {maximum}.")
    return number


def _parse_iso_date(value: object, field: str) -> date:
    try:
        return date.fromisoformat(str(value))
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field} must use YYYY-MM-DD.") from exc


def _parse_timestamp(value: object) -> datetime:
    if value in (None, ""):
        return datetime.now(timezone.utc)
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("submitted_at must be an ISO 8601 timestamp.") from exc
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone(timedelta(hours=8)))
    return parsed.astimezone(timezone.utc)


def _can_view_employee(user: User, employee: EmployeeProfile) -> bool:
    if user.role == ROLE_EMPLOYER:
        return (
            user.employer_profile is not None
            and employee.employer_id == user.employer_profile.id
        )
    if user.role == ROLE_WORKER:
        return employee.user_id == user.id
    return user.role in READ_ONLY_ROLES


def _can_view_run(user: User, run: PayrollRun) -> bool:
    return _can_view_employee(user, run.employee)


def _run_query_for(user: User):
    query = PayrollRun.query
    if user.role == ROLE_EMPLOYER:
        if user.employer_profile is None:
            return query.filter(PayrollRun.id == -1)
        return query.filter(PayrollRun.employer_id == user.employer_profile.id)
    if user.role == ROLE_WORKER:
        if user.employee_profile is None:
            return query.filter(PayrollRun.id == -1)
        return query.filter(PayrollRun.employee_id == user.employee_profile.id)
    return query


def _audit(
    actor_id: int | None,
    action: str,
    entity_type: str,
    entity_id: int | None,
    detail: dict | None = None,
) -> None:
    db.session.add(
        AuditLog(
            actor_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            detail=json_safe(detail or {}),
        )
    )


@payroll_bp.route("/api/employees", methods=["GET"])
@role_required(ROLE_EMPLOYER, *READ_ONLY_ROLES)
def list_employees():
    user = get_current_user()
    query = EmployeeProfile.query
    if user.role == ROLE_EMPLOYER:
        if user.employer_profile is None:
            return jsonify({"employees": []})
        query = query.filter_by(employer_id=user.employer_profile.id)

    employees = query.order_by(EmployeeProfile.display_name.asc()).all()
    return jsonify({"employees": [employee.to_dict() for employee in employees]})


@payroll_bp.route("/api/employees", methods=["POST"])
@role_required(ROLE_EMPLOYER)
def create_employee():
    user = get_current_user()
    employer = user.employer_profile
    if employer is None:
        return jsonify({"error": "Employer profile is missing."}), 400

    data = request.get_json(silent=True) or {}
    try:
        display_name = str(data.get("display_name") or "").strip()
        if not display_name:
            raise ValueError("display_name is required.")
        region = normalize_region(str(data.get("region") or employer.region))
        area_class = _area_class(data.get("area_class", employer.area_class))
        monthly_wage = _positive_float(data.get("monthly_wage"), "monthly_wage")
        employment_status = _employment_status(data.get("employment_status"))
        wallet_address = normalize_wallet_address(data.get("wallet_address"))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    employee = EmployeeProfile(
        employer_id=employer.id,
        employee_code=_generate_employee_code(),
        display_name=display_name,
        region=region,
        area_class=area_class,
        monthly_wage=monthly_wage,
        employment_status=employment_status,
        wallet_address=wallet_address,
    )
    db.session.add(employee)
    db.session.flush()
    _audit(user.id, "employee.create", "employee", employee.id)
    db.session.commit()

    return jsonify({"employee": employee.to_dict()}), 201


@payroll_bp.route("/api/employees/<int:employee_id>", methods=["GET"])
@role_required(ROLE_EMPLOYER, ROLE_WORKER, *READ_ONLY_ROLES)
def get_employee(employee_id: int):
    user = get_current_user()
    employee = db.session.get(EmployeeProfile, employee_id)
    if employee is None:
        return jsonify({"error": "Employee not found."}), 404
    if not _can_view_employee(user, employee):
        return jsonify({"error": "Insufficient role"}), 403
    return jsonify({"employee": employee.to_dict()})


@payroll_bp.route("/api/employees/<int:employee_id>", methods=["PATCH"])
@role_required(ROLE_EMPLOYER)
def update_employee(employee_id: int):
    user = get_current_user()
    employee = db.session.get(EmployeeProfile, employee_id)
    if employee is None:
        return jsonify({"error": "Employee not found."}), 404
    if not _can_view_employee(user, employee):
        return jsonify({"error": "Insufficient role"}), 403

    data = request.get_json(silent=True) or {}
    try:
        if "display_name" in data:
            display_name = str(data.get("display_name") or "").strip()
            if not display_name:
                raise ValueError("display_name cannot be empty.")
            employee.display_name = display_name
        if "region" in data:
            employee.region = normalize_region(str(data.get("region")))
        if "area_class" in data:
            employee.area_class = _area_class(data.get("area_class"))
        if "monthly_wage" in data:
            employee.monthly_wage = _positive_float(
                data.get("monthly_wage"), "monthly_wage"
            )
        if "employment_status" in data:
            employee.employment_status = _employment_status(
                data.get("employment_status")
            )
        if "wallet_address" in data:
            employee.wallet_address = normalize_wallet_address(
                data.get("wallet_address")
            )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    _audit(user.id, "employee.update", "employee", employee.id)
    db.session.commit()
    return jsonify({"employee": employee.to_dict()})


@payroll_bp.route("/api/payroll-runs", methods=["POST"])
@role_required(ROLE_EMPLOYER)
def create_payroll_run():
    user = get_current_user()
    employer = user.employer_profile
    if employer is None:
        return jsonify({"error": "Employer profile is missing."}), 400

    data = request.get_json(silent=True) or {}
    try:
        employee_id = int(data.get("employee_id"))
    except (TypeError, ValueError):
        return jsonify({"error": "employee_id must be an integer."}), 400
    employee = db.session.get(EmployeeProfile, employee_id)
    if employee is None:
        return jsonify({"error": "Employee not found."}), 404
    if employee.employer_id != employer.id:
        return jsonify({"error": "Employee not found."}), 404

    today = date.today()
    default_start = today.replace(day=1)
    try:
        period_start = _parse_iso_date(
            data.get("period_start", default_start.isoformat()), "period_start"
        )
        period_end = _parse_iso_date(
            data.get("period_end", today.isoformat()), "period_end"
        )
        if period_end < period_start:
            raise ValueError("period_end cannot be before period_start.")
        days_in_period = _bounded_int(
            data.get("days_in_period", 26), "days_in_period", 1, MAX_DAYS
        )
        hours_per_day = _positive_float(
            data.get("hours_per_day", 8.0), "hours_per_day"
        )
        if hours_per_day > MAX_HOURS_PER_DAY:
            raise ValueError(f"hours_per_day cannot exceed {MAX_HOURS_PER_DAY:g}.")
        monthly_wage = _positive_float(
            data.get("monthly_wage", employee.monthly_wage), "monthly_wage"
        )
        authorized = float(data.get("authorized_deductions", 0) or 0)
        if authorized < 0:
            raise ValueError("authorized_deductions cannot be negative.")
        submitted_at = _parse_timestamp(data.get("submitted_at"))
    except (TypeError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400

    remittances = data.get("remittances") or {}
    if not isinstance(remittances, dict):
        return jsonify({"error": "remittances must be an object."}), 400

    as_of = data.get("as_of") or period_end.isoformat()
    try:
        salary = compute_salary(
            monthly_wage=monthly_wage,
            region=employee.region,
            area_class=employee.area_class,
            authorized_deductions=authorized,
            days_in_month=days_in_period,
            pay_date=as_of,
        )
    except (TypeError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400

    attendance_days = [
        {
            "date": (period_start + timedelta(days=index)).isoformat(),
            "hours_worked": hours_per_day,
            "overtime_hours": 0,
        }
        for index in range(days_in_period)
    ]
    submission = {
        "monthly_wage": monthly_wage,
        "region": employee.region,
        "area_class": employee.area_class,
        "as_of": as_of,
        "sss_deduction": salary["statutory_deductions"]["sss"]["employee_share"],
        "philhealth_deduction": salary["statutory_deductions"]["philhealth"][
            "employee_share"
        ],
        "pagibig_deduction": salary["statutory_deductions"]["pagibig"][
            "employee_share"
        ],
        "attendance": {
            "days": attendance_days,
            "period_days": days_in_period,
            "employment_status": employee.employment_status,
        },
        "submitted_at": submitted_at.isoformat(),
        "remittances": remittances,
    }

    try:
        rule_result = evaluate_payroll_submission(submission)
    except (TypeError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400

    ml_result = ml_service.predict_payroll_anomaly(submission)
    gate = combine_gate(rule_result, ml_result)
    status = {
        "PASS": "APPROVED_PENDING_RELEASE",
        "MANUAL_REVIEW": "MANUAL_REVIEW",
        "PENDING_ML": "PENDING_ML",
    }.get(gate["decision"], "MANUAL_REVIEW")

    snapshot = json_safe(
        {
            "employee": employee.to_dict(),
            "salary": salary,
            "rule_evaluation": rule_result,
            "ml_evaluation": ml_result,
            "gate": gate,
            "release": {
                "executed": False,
                "note": "No on-chain release. Escrow design is pending adviser approval.",
            },
        }
    )

    run = PayrollRun(
        employer_id=employer.id,
        employee_id=employee.id,
        period_start=period_start,
        period_end=period_end,
        days_in_period=days_in_period,
        hours_per_day=hours_per_day,
        monthly_wage=monthly_wage,
        net_salary=float(salary["net_salary"]),
        employee_deductions=float(salary["total_employee_deductions"]),
        employer_contributions=float(salary["employer_statutory_contributions"]),
        decision=gate["decision"],
        gate_reason=gate["reason"],
        status=status,
        anomaly_probability=ml_result.get("anomaly_probability"),
        snapshot=snapshot,
        remittances=json_safe(remittances),
        submitted_at=submitted_at,
    )
    db.session.add(run)
    db.session.flush()
    _audit(
        user.id,
        "payroll_run.create",
        "payroll_run",
        run.id,
        {"decision": run.decision, "status": run.status},
    )
    db.session.commit()

    return jsonify({"payroll_run": run.to_dict()}), 201


@payroll_bp.route("/api/payroll-runs", methods=["GET"])
@role_required(ROLE_EMPLOYER, ROLE_WORKER, *READ_ONLY_ROLES)
def list_payroll_runs():
    user = get_current_user()
    query = _run_query_for(user)
    runs = query.order_by(PayrollRun.created_at.desc()).all()
    return jsonify({"payroll_runs": [run.to_dict() for run in runs]})


@payroll_bp.route("/api/payroll-runs/<int:run_id>", methods=["GET"])
@role_required(ROLE_EMPLOYER, ROLE_WORKER, *READ_ONLY_ROLES)
def get_payroll_run(run_id: int):
    user = get_current_user()
    run = db.session.get(PayrollRun, run_id)
    if run is None:
        return jsonify({"error": "Payroll run not found."}), 404
    if not _can_view_run(user, run):
        return jsonify({"error": "Insufficient role"}), 403
    return jsonify({"payroll_run": run.to_dict()})
