import math

from flask import Blueprint, jsonify, request

from services.ml_service import ml_service
from services.rule_engine import (
    combine_gate,
    compute_pagibig,
    compute_philhealth,
    compute_salary,
    compute_sss,
    check_withholding_tax,
    enforce_deduction_cap,
    evaluate_payroll_submission,
    get_minimum_wage_info,
)
from services.serialization import json_safe as _json_safe

ml_bp = Blueprint("ml", __name__)


@ml_bp.route("/api/ml/compute-salary", methods=["POST"])
def api_compute_salary():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body required"}), 400

    monthly_wage = data.get("monthly_wage")
    region = data.get("region")
    if monthly_wage is None or region is None:
        return jsonify({"error": "monthly_wage and region are required"}), 400

    try:
        result = compute_salary(
            monthly_wage=float(monthly_wage),
            region=region,
            tenure_months=int(data.get("tenure_months", 12)),
            area_class=data.get("area_class", "cities"),
            authorized_deductions=float(data.get("authorized_deductions", 0) or 0),
            days_in_month=int(data.get("days_in_month", 26)),
            pay_date=data.get("pay_date"),
        )
        return jsonify(_json_safe(result))
    except (TypeError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400


@ml_bp.route("/api/ml/minimum-wage", methods=["GET"])
def api_minimum_wage():
    region = request.args.get("region", "NCR")
    area_class = request.args.get("area_class", "cities")
    as_of = request.args.get("as_of")
    try:
        info = get_minimum_wage_info(region, area_class, as_of)
        return jsonify(_json_safe(info))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 404


@ml_bp.route("/api/ml/contributions", methods=["POST"])
def api_contributions():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body required"}), 400

    monthly_wage = data.get("monthly_wage")
    if monthly_wage is None:
        return jsonify({"error": "monthly_wage is required"}), 400

    try:
        wage = float(monthly_wage)
    except (TypeError, ValueError):
        return jsonify({"error": "monthly_wage must be a number"}), 400

    sss = compute_sss(wage)
    philhealth = compute_philhealth(wage)
    pagibig = compute_pagibig(wage)
    tax = check_withholding_tax(wage * 12, 0)
    authorized = enforce_deduction_cap(wage, float(data.get("authorized_deductions", 0) or 0))

    return jsonify(
        _json_safe(
            {
                "monthly_wage": wage,
                "sss": sss,
                "philhealth": philhealth,
                "pagibig": pagibig,
                "withholding_tax": tax,
                "authorized_deductions": authorized,
                "employee_statutory_total": round(
                    sss["employee_share"]
                    + philhealth["employee_share"]
                    + pagibig["employee_share"],
                    2,
                ),
                "employer_statutory_total": round(
                    sss["employer_share"]
                    + philhealth["employer_share"]
                    + pagibig["employer_share"],
                    2,
                ),
            }
        )
    )


@ml_bp.route("/api/ml/evaluate-rules", methods=["POST"])
def api_evaluate_rules():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body required"}), 400

    try:
        result = evaluate_payroll_submission(data)
        return jsonify(_json_safe(result))
    except (TypeError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400


@ml_bp.route("/api/ml/score-transaction", methods=["POST"])
def api_score_transaction():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body required"}), 400

    required_fields = [
        "amount",
        "amount_log",
        "amount_deviation",
        "velocity_24h",
        "velocity_7d",
        "hour_of_day",
        "is_weekend",
        "is_holiday",
        "balance_delta",
        "is_new_payee",
        "amount_ratio_to_avg",
    ]
    missing = [field for field in required_fields if field not in data]
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    result = ml_service.predict_fraud(data)
    if "error" in result:
        return jsonify(result), 503

    return jsonify(_json_safe(result))


@ml_bp.route("/api/ml/employer-risk", methods=["POST"])
def api_employer_risk():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body required"}), 400

    required_fields = [
        "payment_regularity",
        "wage_vs_min_ratio",
        "compliance_score",
        "turnover_rate",
        "complaint_count",
        "registered_employees",
        "total_disbursements",
    ]
    missing = [field for field in required_fields if field not in data]
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    result = ml_service.predict_employer_risk(data)
    if "error" in result:
        return jsonify(result), 503

    return jsonify(_json_safe(result))


@ml_bp.route("/api/ml/employee-risk", methods=["POST"])
def api_employee_risk():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body required"}), 400

    required_fields = [
        "region",
        "tenure_months",
        "monthly_wage",
        "dispute_count",
        "employment_months",
        "has_13th_month",
        "sss_paid",
        "philhealth_paid",
        "pagibig_paid",
    ]
    missing = [field for field in required_fields if field not in data]
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    result = ml_service.predict_employee_risk(data)
    if "error" in result:
        return jsonify(result), 503

    return jsonify(_json_safe(result))


@ml_bp.route("/api/ml/contract-safety", methods=["POST"])
def api_contract_safety():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body required"}), 400

    required_fields = [
        "push_count",
        "sstore_count",
        "sload_count",
        "call_count",
        "delegatecall_count",
        "selfdestruct_count",
        "callvalue_check",
        "reentrancy_guard",
        "has_events",
        "function_count",
        "state_var_count",
        "external_calls",
        "timestamp_usage",
        "assembly_usage",
    ]
    missing = [field for field in required_fields if field not in data]
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    result = ml_service.predict_contract_safety(data)
    if "error" in result:
        return jsonify(result), 503

    return jsonify(_json_safe(result))


@ml_bp.route("/api/ml/validate-payout", methods=["POST"])
def api_validate_payout():
    """Run the pre-execution gate: R1-R8 plus the Naive Bayes classifier."""
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body required"}), 400

    monthly_wage = data.get("monthly_wage")
    region = data.get("region")
    to_address = data.get("to_address")
    if monthly_wage is None or region is None or to_address is None:
        return jsonify(
            {"error": "monthly_wage, region, and to_address are required"}
        ), 400

    submission = {
        "monthly_wage": monthly_wage,
        "region": region,
        "area_class": data.get("area_class", "cities"),
        "as_of": data.get("as_of"),
        "sss_deduction": data.get("sss_deduction"),
        "philhealth_deduction": data.get("philhealth_deduction"),
        "pagibig_deduction": data.get("pagibig_deduction"),
        "attendance": data.get("attendance"),
        "submitted_at": data.get("submitted_at"),
        "remittances": data.get("remittances"),
        "monthly_hour_limit": data.get("monthly_hour_limit"),
    }

    try:
        rule_result = evaluate_payroll_submission(submission)
    except (TypeError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400

    ml_result = ml_service.predict_payroll_anomaly(submission)
    gate = combine_gate(rule_result, ml_result)

    return jsonify(
        _json_safe(
            {
                "approved": gate["decision"] == "PASS",
                "decision": gate["decision"],
                "gate": gate,
                "rule_evaluation": rule_result,
                "ml_evaluation": ml_result,
                "to_address": to_address,
                "compliance_flags": {
                    "minimum_wage_met": "R1" not in rule_result["violations"],
                    "statutory_rules_passed": not rule_result["violations"],
                },
            }
        )
    )
