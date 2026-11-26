"""Account registration, login, and worker linking.

Public registration is limited to employer and worker roles. Admin, DOLE, and
Barangay roles are reserved for a later provisioning flow; they are not
self-assigned. Passwords are hashed with Werkzeug and JWTs carry the role as a
claim.
"""

from __future__ import annotations

from functools import wraps

from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from extensions import db
from models.tables import (
    PUBLIC_ROLES,
    ROLE_EMPLOYER,
    ROLE_WORKER,
    EmployeeProfile,
    EmployerProfile,
    User,
)
from services.rule_engine import normalize_region

auth_bp = Blueprint("auth", __name__)

MIN_PASSWORD_LENGTH = 8
AREA_CLASSES = {"cities", "other"}


def get_current_user() -> User | None:
    identity = get_jwt_identity()
    if identity is None:
        return None
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return None
    return db.session.get(User, user_id)


def role_required(*roles: str):
    def decorator(view):
        @wraps(view)
        @jwt_required()
        def wrapper(*args, **kwargs):
            user = get_current_user()
            if user is None:
                return jsonify({"error": "Unknown account"}), 401
            if user.role not in roles:
                return jsonify({"error": "Insufficient role"}), 403
            return view(*args, **kwargs)

        return wrapper

    return decorator


def _normalize_email(value: object) -> str:
    email = str(value or "").strip().lower()
    if not email or "@" not in email or email.startswith("@") or email.endswith("@"):
        raise ValueError("A valid email address is required.")
    return email


def _normalize_region(value: object) -> str:
    return normalize_region(str(value or "NCR"))


def _normalize_area_class(value: object) -> str:
    area = str(value or "cities").strip().lower()
    if area not in AREA_CLASSES:
        raise ValueError("area_class must be 'cities' or 'other'.")
    return area


def _issue_token(user: User) -> str:
    return create_access_token(
        identity=str(user.id),
        additional_claims={
            "role": user.role,
            "display_name": user.display_name,
        },
    )


def _auth_payload(user: User) -> dict:
    payload = {"user": user.to_dict(), "token": _issue_token(user)}
    if user.employer_profile is not None:
        payload["employer_profile"] = user.employer_profile.to_dict()
    if user.employee_profile is not None:
        payload["employee_profile"] = user.employee_profile.to_dict()
    return payload


def _link_employee_code(user: User, code: object) -> EmployeeProfile:
    employee_code = str(code or "").strip().upper()
    if not employee_code:
        raise ValueError("employee_code is required.")

    profile = EmployeeProfile.query.filter_by(employee_code=employee_code).first()
    if profile is None:
        raise ValueError("Unknown employee code.")
    if profile.user_id is not None:
        raise ValueError("That employee code is already linked to an account.")

    profile.user_id = user.id
    return profile


@auth_bp.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    try:
        email = _normalize_email(data.get("email"))
        password = str(data.get("password") or "")
        display_name = str(data.get("display_name") or "").strip()
        role = str(data.get("role") or ROLE_WORKER).strip().lower()

        if len(password) < MIN_PASSWORD_LENGTH:
            raise ValueError(
                f"password must be at least {MIN_PASSWORD_LENGTH} characters."
            )
        if not display_name:
            raise ValueError("display_name is required.")
        if role not in PUBLIC_ROLES:
            raise ValueError("role must be 'employer' or 'worker'.")

        region = _normalize_region(data.get("region"))
        area_class = _normalize_area_class(data.get("area_class"))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    if User.query.filter_by(email=email).first() is not None:
        return jsonify({"error": "An account with that email already exists."}), 409

    user = User(
        email=email,
        password_hash=generate_password_hash(password),
        role=role,
        display_name=display_name,
    )
    db.session.add(user)
    db.session.flush()

    try:
        if role == ROLE_EMPLOYER:
            db.session.add(
                EmployerProfile(
                    user_id=user.id,
                    region=region,
                    area_class=area_class,
                )
            )
        elif data.get("employee_code"):
            _link_employee_code(user, data.get("employee_code"))
    except ValueError as exc:
        db.session.rollback()
        return jsonify({"error": str(exc)}), 400

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "An account with that email already exists."}), 409

    return jsonify(_auth_payload(user)), 201


@auth_bp.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    user = User.query.filter_by(email=email).first()
    if user is None or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    return jsonify(_auth_payload(user))


@auth_bp.route("/api/auth/me", methods=["GET"])
@jwt_required()
def me():
    user = get_current_user()
    if user is None:
        return jsonify({"error": "Unknown account"}), 401

    payload = _auth_payload(user)
    payload.pop("token", None)
    payload["claims_role"] = get_jwt().get("role")
    return jsonify(payload)


@auth_bp.route("/api/employees/link", methods=["POST"])
@role_required(ROLE_WORKER)
def link_employee():
    user = get_current_user()
    if user.employee_profile is not None:
        return jsonify({"error": "This account is already linked."}), 409

    data = request.get_json(silent=True) or {}
    try:
        profile = _link_employee_code(user, data.get("employee_code"))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "That employee code is already linked."}), 409
    return jsonify({"employee_profile": profile.to_dict()})
