"""Philippine statutory payroll rules for kasambahay (RA 10361).

Data sources (verified 2026-11-26):

* RA 10361 (Batas Kasambahay), sections 24 (minimum wage), 25 (payment of
  wages), 26 (pay slip), and 30 (SSS / PhilHealth / Pag-IBIG coverage).
* NWPC "Current Monthly Minimum Wage for Domestic Workers" (as of
  2026-09-02) plus RTWPB domestic-worker wage orders issued after that date.
* SSS: 15% total contribution (10% employer / 5% employee), monthly salary
  credit range PHP 5,000 - PHP 35,000 (2025 schedule).
* PhilHealth: 5% premium, income floor PHP 10,000, ceiling PHP 100,000
  (Universal Health Care Act).
* Pag-IBIG: 2% employee / 2% employer, fund salary cap PHP 10,000
  (maximum PHP 200 per side).
* Labor Code: 8-hour daily work limit; a 6-day workweek gives the 208-hour
  monthly threshold used by R6.

This module computes statutory amounts. It is not a substitute for an
adviser's legal review, and the wage table only contains orders verified on
the date above. Older effective dates raise ``ValueError`` instead of
guessing a historical rate.
"""

from __future__ import annotations

import math
import re
from datetime import date, datetime, time, timedelta, timezone


# Minimum wage: NWPC domestic-worker wage orders

# area_class:
#   "all"    one rate for the whole region
#   "cities" cities and first-class municipalities
#   "other"  other municipalities
#
# The table stores the orders verified on 2026-11-26. Earlier orders are
# included only where they were needed to keep ``as_of`` lookups honest.
WAGE_ORDERS: list[dict] = [
    {
        "region": "NCR",
        "area_class": "all",
        "monthly": 7800,
        "wage_order": "NCR-DW-06",
        "effective_from": "2026-02-07",
    },
    {
        "region": "CAR",
        "area_class": "all",
        "monthly": 6600,
        "wage_order": "CAR-DW-07",
        "effective_from": "2025-12-30",
    },
    {
        "region": "I",
        "area_class": "all",
        "monthly": 6700,
        "wage_order": "RB 1-DW-06",
        "effective_from": "2025-11-19",
    },
    {
        "region": "II",
        "area_class": "all",
        "monthly": 6500,
        "wage_order": "02-DW-07",
        "effective_from": "2025-11-05",
    },
    {
        "region": "III",
        "area_class": "all",
        "monthly": 6500,
        "wage_order": "RBIII-DW-05",
        "effective_from": "2025-10-30",
    },
    {
        "region": "IV-A",
        "area_class": "all",
        "monthly": 6750,
        "wage_order": "RB-IVA-DW-05",
        "effective_from": "2025-03-07",
    },
    {
        "region": "IV-A",
        "area_class": "all",
        "monthly": 7500,
        "wage_order": "RB-IVA-DW-06",
        "effective_from": "2026-10-26",
    },
    {
        "region": "IV-B",
        "area_class": "all",
        "monthly": 7000,
        "wage_order": "RB-MIMAROPA-DW-06",
        "effective_from": "2026-01-01",
    },
    {
        "region": "V",
        "area_class": "all",
        "monthly": 6000,
        "wage_order": "RBV-DW-04",
        "effective_from": "2025-04-05",
    },
    {
        "region": "VI",
        "area_class": "all",
        "monthly": 6500,
        "wage_order": "RBVI-DW-07",
        "effective_from": "2025-11-19",
    },
    {
        "region": "VI",
        "area_class": "all",
        "monthly": 7000,
        "wage_order": "RBVI-DW-08",
        "effective_from": "2026-11-20",
    },
    {
        "region": "VII",
        "area_class": "all",
        "monthly": 7000,
        "wage_order": "ROVII-DW-05",
        "effective_from": "2025-10-04",
    },
    {
        "region": "VII",
        "area_class": "all",
        "monthly": 7500,
        "wage_order": "ROVII-DW-06",
        "effective_from": "2026-10-14",
    },
    {
        "region": "VIII",
        "area_class": "cities",
        "monthly": 6400,
        "wage_order": "RBVIII-DW-06",
        "effective_from": "2025-12-08",
    },
    {
        "region": "VIII",
        "area_class": "other",
        "monthly": 5800,
        "wage_order": "RBVIII-DW-06",
        "effective_from": "2025-12-08",
    },
    {
        "region": "IX",
        "area_class": "cities",
        "monthly": 6000,
        "wage_order": "RIX-DW-06",
        "effective_from": "2026-05-20",
    },
    {
        "region": "IX",
        "area_class": "other",
        "monthly": 5500,
        "wage_order": "RIX-DW-06",
        "effective_from": "2026-05-20",
    },
    {
        "region": "X",
        "area_class": "all",
        "monthly": 6500,
        "wage_order": "RBX-DW-06",
        "effective_from": "2026-01-16",
    },
    {
        "region": "XI",
        "area_class": "all",
        "monthly": 6500,
        "wage_order": "RB XI-DW-04",
        "effective_from": "2026-03-13",
    },
    {
        "region": "XII",
        "area_class": "all",
        "monthly": 6000,
        "wage_order": "RB XII-DW-05",
        "effective_from": "2025-11-02",
    },
    {
        "region": "XII",
        "area_class": "all",
        "monthly": 6450,
        "wage_order": "XII-DW-06",
        "effective_from": "2026-11-22",
    },
    {
        "region": "XIII",
        "area_class": "all",
        "monthly": 6500,
        "wage_order": "XIII-DW-06",
        "effective_from": "2026-01-03",
    },
    {
        "region": "BARMM",
        "area_class": "all",
        "monthly": 5500,
        "wage_order": "BARMM-DW-02",
        "effective_from": "2026-01-08",
    },
]

REGION_ALIASES = {
    "ncr": "NCR",
    "national capital region": "NCR",
    "metro manila": "NCR",
    "car": "CAR",
    "cordillera": "CAR",
    "cordillera administrative region": "CAR",
    "i": "I",
    "region i": "I",
    "ilocos": "I",
    "ilocos region": "I",
    "ii": "II",
    "region ii": "II",
    "cagayan valley": "II",
    "iii": "III",
    "region iii": "III",
    "central luzon": "III",
    "iv-a": "IV-A",
    "iva": "IV-A",
    "region iv-a": "IV-A",
    "calabarzon": "IV-A",
    "iv-b": "IV-B",
    "ivb": "IV-B",
    "region iv-b": "IV-B",
    "mimaropa": "IV-B",
    "v": "V",
    "region v": "V",
    "bicol": "V",
    "bicol region": "V",
    "vi": "VI",
    "region vi": "VI",
    "western visayas": "VI",
    "vii": "VII",
    "region vii": "VII",
    "central visayas": "VII",
    "viii": "VIII",
    "region viii": "VIII",
    "eastern visayas": "VIII",
    "ix": "IX",
    "region ix": "IX",
    "zamboanga peninsula": "IX",
    "x": "X",
    "region x": "X",
    "northern mindanao": "X",
    "xi": "XI",
    "region xi": "XI",
    "davao": "XI",
    "davao region": "XI",
    "xii": "XII",
    "region xii": "XII",
    "soccsksargen": "XII",
    "xiii": "XIII",
    "region xiii": "XIII",
    "caraga": "XIII",
    "barmm": "BARMM",
    "bangsamoro": "BARMM",
}

AREA_ALIASES = {
    "all": "all",
    "any": "all",
    "cities": "cities",
    "city": "cities",
    "cities_and_first_class": "cities",
    "cities and first class municipalities": "cities",
    "urban": "cities",
    "other": "other",
    "other_municipalities": "other",
    "other municipalities": "other",
    "rural": "other",
}


# Contribution rules

SSS_EMPLOYER_RATE = 0.10
SSS_EMPLOYEE_RATE = 0.05
SSS_TOTAL_RATE = SSS_EMPLOYER_RATE + SSS_EMPLOYEE_RATE
SSS_MSC_MIN = 5000
SSS_MSC_MAX = 35000
SSS_MSC_STEP = 500

PHILHEALTH_RATE = 0.05
PHILHEALTH_INCOME_FLOOR = 10000
PHILHEALTH_INCOME_CEILING = 100000

PAGIBIG_EMPLOYER_RATE = 0.02
PAGIBIG_EMPLOYEE_RATE = 0.02
PAGIBIG_FUND_SALARY_CAP = 10000

# RA 10361 section 30: the employer pays the full premium below PHP 5,000.
EMPLOYER_PAYS_ALL_BELOW = 5000

# Labor Code: 8 hours per day, 6-day workweek.
LEGAL_DAILY_HOURS = 8.0
LEGAL_MONTHLY_HOURS = 208.0  # 8 hours x 26 days
SUBMISSION_WINDOW_START = time(5, 0)
SUBMISSION_WINDOW_END = time(23, 0)

# Tolerance for comparing declared deductions with computed amounts.
DEDUCTION_TOLERANCE = 1.00

# BIR TRAIN law withholding tax table (2023 onwards).
WITHHOLDING_TAX_BRACKETS = [
    (250_000, 0.00, 0),
    (400_000, 0.15, 0),
    (800_000, 0.20, 22_500),
    (2_000_000, 0.25, 102_500),
    (8_000_000, 0.30, 402_500),
    (float("inf"), 0.35, 2_202_500),
]


# Helpers

def _coerce_date(value: date | datetime | str | None) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value))


def normalize_region(region: str) -> str:
    key = re.sub(r"\s+", " ", str(region).strip().lower())
    if key in {"nir", "negros island region"}:
        raise ValueError(
            "NIR has no separate domestic-worker wage order. Use Region VI for "
            "Negros Occidental or Region VII for Negros Oriental and Siquijor."
        )
    try:
        return REGION_ALIASES[key]
    except KeyError as exc:
        supported = ", ".join(sorted({row["region"] for row in WAGE_ORDERS}))
        raise ValueError(
            f"Unknown region {region!r}. Supported regions: {supported}."
        ) from exc


def normalize_area_class(area_class: str | None) -> str:
    key = re.sub(r"\s+", " ", str(area_class or "cities").strip().lower())
    return AREA_ALIASES.get(key, "cities")


def get_minimum_wage_info(
    region: str,
    area_class: str = "cities",
    as_of: date | datetime | str | None = None,
) -> dict:
    """Return the verified domestic-worker minimum wage and its wage order."""
    region_code = normalize_region(region)
    area = normalize_area_class(area_class)
    as_of_date = _coerce_date(as_of) or date.today()

    candidates = [
        row
        for row in WAGE_ORDERS
        if row["region"] == region_code
        and row["area_class"] in ("all", area)
        and date.fromisoformat(row["effective_from"]) <= as_of_date
    ]
    if not candidates:
        earliest = min(
            date.fromisoformat(row["effective_from"])
            for row in WAGE_ORDERS
            if row["region"] == region_code
        )
        raise ValueError(
            f"No verified {region_code} domestic-worker wage order on file for "
            f"{as_of_date.isoformat()} (earliest: {earliest.isoformat()})."
        )

    row = max(candidates, key=lambda item: item["effective_from"])
    return {
        "region": region_code,
        "area_class": area,
        "as_of": as_of_date.isoformat(),
        "monthly": row["monthly"],
        "wage_order": row["wage_order"],
        "effective_from": row["effective_from"],
    }


def get_minimum_wage(
    region: str,
    area_class: str = "cities",
    as_of: date | datetime | str | None = None,
) -> float:
    return float(get_minimum_wage_info(region, area_class, as_of)["monthly"])


def _sss_msc(monthly_wage: float) -> int:
    """Monthly salary credit for the 2025 SSS table (PHP 500 steps)."""
    if monthly_wage <= SSS_MSC_MIN:
        return SSS_MSC_MIN
    if monthly_wage >= SSS_MSC_MAX:
        return SSS_MSC_MAX
    bracket = math.floor(monthly_wage / SSS_MSC_STEP + 0.5) * SSS_MSC_STEP
    return int(min(max(bracket, SSS_MSC_MIN), SSS_MSC_MAX))


# Statutory contributions

def compute_sss(monthly_wage: float, as_of: date | None = None) -> dict:
    """SSS contribution using the 2025 schedule and RA 10361 section 30."""
    wage = float(monthly_wage)
    msc = _sss_msc(wage)
    employer_share = msc * SSS_EMPLOYER_RATE
    employer_pays_all = wage < EMPLOYER_PAYS_ALL_BELOW
    employee_share = 0.0 if employer_pays_all else msc * SSS_EMPLOYEE_RATE

    return {
        "msc": msc,
        "employer_rate": SSS_EMPLOYER_RATE,
        "employee_rate": SSS_EMPLOYEE_RATE,
        "employer_share": round(employer_share, 2),
        "employee_share": round(employee_share, 2),
        "total": round(employer_share + employee_share, 2),
        "employer_pays_all": employer_pays_all,
    }


def compute_philhealth(monthly_wage: float, as_of: date | None = None) -> dict:
    """PhilHealth premium: 5% of salary within the income floor/ceiling."""
    wage = float(monthly_wage)
    base = min(max(wage, PHILHEALTH_INCOME_FLOOR), PHILHEALTH_INCOME_CEILING)
    total_premium = base * PHILHEALTH_RATE
    employer_pays_all = wage < EMPLOYER_PAYS_ALL_BELOW

    if employer_pays_all:
        employer_share = total_premium
        employee_share = 0.0
    else:
        employer_share = total_premium / 2
        employee_share = total_premium / 2

    return {
        "rate": PHILHEALTH_RATE,
        "income_base": base,
        "total_premium": round(total_premium, 2),
        "employer_share": round(employer_share, 2),
        "employee_share": round(employee_share, 2),
        "employer_pays_all": employer_pays_all,
    }


def compute_pagibig(monthly_wage: float, as_of: date | None = None) -> dict:
    """Pag-IBIG: 2% per side on a fund salary capped at PHP 10,000."""
    wage = float(monthly_wage)
    fund_salary = min(wage, PAGIBIG_FUND_SALARY_CAP)
    employer_pays_all = wage < EMPLOYER_PAYS_ALL_BELOW

    employer_share = fund_salary * PAGIBIG_EMPLOYER_RATE
    employee_share = 0.0 if employer_pays_all else fund_salary * PAGIBIG_EMPLOYEE_RATE

    return {
        "fund_salary": round(fund_salary, 2),
        "employee_rate": PAGIBIG_EMPLOYEE_RATE,
        "employer_rate": PAGIBIG_EMPLOYER_RATE,
        "employee_share": round(employee_share, 2),
        "employer_share": round(employer_share, 2),
        "employer_pays_all": employer_pays_all,
        "note": "PHP 100 is a contribution cap, not a minimum.",
    }


def compute_13th_month(total_basic_salary: float) -> dict:
    monthly_13th = float(total_basic_salary) / 12
    return {
        "annual_basic": float(total_basic_salary),
        "monthly_13th": round(monthly_13th, 2),
        "total_13th_month": round(float(total_basic_salary), 2),
    }


def _annual_withholding_tax(taxable_annual: float) -> float:
    lower = 0.0
    for upper, rate, base_tax in WITHHOLDING_TAX_BRACKETS:
        if taxable_annual <= upper:
            return base_tax + rate * max(0.0, taxable_annual - lower)
        lower = upper
    return 0.0


def compute_withholding_tax_monthly(monthly_taxable_compensation: float) -> float:
    annual = float(monthly_taxable_compensation) * 12
    return round(_annual_withholding_tax(annual) / 12, 2)


def check_withholding_tax(
    annual_compensation: float,
    annual_benefits: float,
    as_of: date | None = None,
) -> dict:
    tax_free_ceiling = 250_000
    benefits_ceiling = 90_000

    taxable_benefits = max(0.0, float(annual_benefits) - benefits_ceiling)
    taxable_compensation = max(0.0, float(annual_compensation) - tax_free_ceiling)
    taxable_income = taxable_compensation + taxable_benefits
    tax_due = _annual_withholding_tax(taxable_income)

    return {
        "annual_compensation": float(annual_compensation),
        "is_tax_exempt": taxable_income <= 0,
        "tax_free_ceiling": tax_free_ceiling,
        "benefits_ceiling": benefits_ceiling,
        "taxable_benefits": round(taxable_benefits, 2),
        "taxable_income": round(taxable_income, 2),
        "annual_tax_due": round(tax_due, 2),
        "monthly_tax_due": round(tax_due / 12, 2),
    }


def enforce_deduction_cap(monthly_wage: float, authorized_deductions: float) -> dict:
    """Cap non-statutory deductions at 20% of the monthly wage.

    Statutory contributions (SSS, PhilHealth, Pag-IBIG, withholding tax) are
    mandated by law and are not subject to this cap.
    """
    max_pct = 0.20
    max_deduction = float(monthly_wage) * max_pct
    capped = min(float(authorized_deductions), max_deduction)
    return {
        "original_deductions": round(float(authorized_deductions), 2),
        "max_allowed": round(max_deduction, 2),
        "applied": round(capped, 2),
        "exceeded": bool(authorized_deductions > max_deduction),
    }


# Salary computation

def compute_salary(
    monthly_wage: float,
    region: str,
    tenure_months: int = 12,
    pay_date: date | None = None,
    area_class: str = "cities",
    authorized_deductions: float = 0.0,
    days_in_month: int = 26,
) -> dict:
    """Compute statutory contributions, net pay, and employer cost."""
    pay_date = _coerce_date(pay_date) or date.today()
    wage = float(monthly_wage)
    wage_info = get_minimum_wage_info(region, area_class, pay_date)
    min_wage = float(wage_info["monthly"])

    sss = compute_sss(wage, pay_date)
    philhealth = compute_philhealth(wage, pay_date)
    pagibig = compute_pagibig(wage, pay_date)

    employee_statutory = (
        sss["employee_share"]
        + philhealth["employee_share"]
        + pagibig["employee_share"]
    )
    employer_statutory = (
        sss["employer_share"]
        + philhealth["employer_share"]
        + pagibig["employer_share"]
    )

    monthly_tax = compute_withholding_tax_monthly(wage)
    deduction_check = enforce_deduction_cap(wage, authorized_deductions)

    total_employee_deductions = (
        employee_statutory + monthly_tax + deduction_check["applied"]
    )
    net_salary = wage - total_employee_deductions

    daily_rate = wage / days_in_month if days_in_month else 0.0
    has_sil = int(tenure_months) >= 12
    sil_days = 5 if has_sil else 0

    return {
        "region": wage_info["region"],
        "area_class": wage_info["area_class"],
        "minimum_wage": min_wage,
        "wage_order": wage_info["wage_order"],
        "wage_order_effective_from": wage_info["effective_from"],
        "below_minimum": bool(wage < min_wage),
        "monthly_wage": round(wage, 2),
        "daily_rate": round(daily_rate, 2),
        "statutory_deductions": {
            "sss": sss,
            "philhealth": philhealth,
            "pagibig": pagibig,
        },
        "employee_statutory_deductions": round(employee_statutory, 2),
        "employer_statutory_contributions": round(employer_statutory, 2),
        "withholding_tax": monthly_tax,
        "authorized_deductions": deduction_check,
        "total_employee_deductions": round(total_employee_deductions, 2),
        "net_salary": round(net_salary, 2),
        "total_employer_cost": round(wage + employer_statutory, 2),
        "service_incentive_leave": {
            "eligible": has_sil,
            "days": sil_days,
            "amount": round(daily_rate * sil_days, 2),
        },
        "thirteenth_month": compute_13th_month(wage),
        "compliance": {
            "minimum_wage_met": bool(wage >= min_wage),
            "authorized_deduction_cap_exceeded": deduction_check["exceeded"],
            "tax_exempt": monthly_tax == 0,
        },
    }


# Rule-Based classifier R1-R8 (thesis Chapter 3)

def _rule(rule_id: str, name: str, passed: bool, detail: str) -> dict:
    return {
        "rule": rule_id,
        "name": name,
        "status": "PASS" if passed else "FLAG",
        "passed": bool(passed),
        "detail": detail,
    }


def _declared_amount(payload: dict, key: str) -> float | None:
    value = payload.get(key)
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _parse_submitted_at(value) -> datetime | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        parsed = value
    else:
        try:
            parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        except ValueError:
            return None
    if parsed.tzinfo is None:
        # Payroll submissions are Philippine local time by convention.
        parsed = parsed.replace(tzinfo=timezone(timedelta(hours=8)))
    return parsed.astimezone(timezone(timedelta(hours=8)))


def _has_remittance(value) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return bool(value.strip())
    if isinstance(value, dict):
        return any(bool(item) for item in value.values())
    return bool(value)


def evaluate_payroll_submission(submission: dict) -> dict:
    """Evaluate one payroll submission against statutory rules R1-R8.

    Required keys: ``monthly_wage`` and ``region``. The remaining keys are
    needed to verify their corresponding rules; when a key is missing the
    rule is flagged because compliance cannot be demonstrated.

    Optional keys: ``area_class``, ``as_of``, ``sss_deduction``,
    ``philhealth_deduction``, ``pagibig_deduction``, ``attendance``,
    ``submitted_at``, ``remittances``.
    """
    if not isinstance(submission, dict):
        raise ValueError("submission must be a JSON object")

    if "monthly_wage" not in submission or "region" not in submission:
        raise ValueError("monthly_wage and region are required")

    wage = float(submission["monthly_wage"])
    as_of = _coerce_date(submission.get("as_of"))
    wage_info = get_minimum_wage_info(
        submission["region"], submission.get("area_class", "cities"), as_of
    )
    minimum = float(wage_info["monthly"])

    sss = compute_sss(wage, as_of)
    philhealth = compute_philhealth(wage, as_of)
    pagibig = compute_pagibig(wage, as_of)

    rules = []

    # R1 - minimum wage
    r1_pass = wage >= minimum
    rules.append(
        _rule(
            "R1",
            "Minimum Wage",
            r1_pass,
            f"Submitted PHP {wage:,.2f}; {wage_info['region']} "
            f"{wage_info['area_class']} minimum is PHP {minimum:,.2f} "
            f"under {wage_info['wage_order']} "
            f"(effective {wage_info['effective_from']}).",
        )
    )

    # R2 - SSS contribution
    declared_sss = _declared_amount(submission, "sss_deduction")
    if declared_sss is None:
        rules.append(
            _rule("R2", "SSS Contribution", False, "SSS deduction was not declared.")
        )
    else:
        r2_pass = abs(declared_sss - sss["employee_share"]) <= DEDUCTION_TOLERANCE
        rules.append(
            _rule(
                "R2",
                "SSS Contribution",
                r2_pass,
                f"Declared PHP {declared_sss:,.2f}; expected employee share is "
                f"PHP {sss['employee_share']:,.2f} on MSC "
                f"PHP {sss['msc']:,.2f}."
                + (
                    " Employer pays the full contribution below PHP 5,000."
                    if sss["employer_pays_all"]
                    else ""
                ),
            )
        )

    # R3 - PhilHealth contribution
    declared_philhealth = _declared_amount(submission, "philhealth_deduction")
    if declared_philhealth is None:
        rules.append(
            _rule(
                "R3",
                "PhilHealth Contribution",
                False,
                "PhilHealth deduction was not declared.",
            )
        )
    else:
        r3_pass = (
            abs(declared_philhealth - philhealth["employee_share"])
            <= DEDUCTION_TOLERANCE
        )
        rules.append(
            _rule(
                "R3",
                "PhilHealth Contribution",
                r3_pass,
                f"Declared PHP {declared_philhealth:,.2f}; expected employee share "
                f"is PHP {philhealth['employee_share']:,.2f} (half of the 5% "
                f"premium on PHP {philhealth['income_base']:,.2f}).",
            )
        )

    # R4 - Pag-IBIG contribution
    declared_pagibig = _declared_amount(submission, "pagibig_deduction")
    if declared_pagibig is None:
        rules.append(
            _rule(
                "R4", "Pag-IBIG Contribution", False, "Pag-IBIG deduction was not declared."
            )
        )
    else:
        r4_pass = (
            abs(declared_pagibig - pagibig["employee_share"]) <= DEDUCTION_TOLERANCE
        )
        rules.append(
            _rule(
                "R4",
                "Pag-IBIG Contribution",
                r4_pass,
                f"Declared PHP {declared_pagibig:,.2f}; expected employee share is "
                f"PHP {pagibig['employee_share']:,.2f} (2% of the "
                f"PHP {pagibig['fund_salary']:,.2f} fund salary; PHP 100 is a "
                f"cap, not a floor).",
            )
        )

    # R5 - daily hours
    attendance = submission.get("attendance") or {}
    days = attendance.get("days") if isinstance(attendance, dict) else None
    if not days:
        rules.append(
            _rule(
                "R5",
                "Daily Hours",
                False,
                "Attendance records were not provided.",
            )
        )
        total_hours = None
    else:
        overtime_gaps = []
        total_hours = 0.0
        for day in days:
            hours = float(day.get("hours_worked", 0) or 0)
            overtime = float(day.get("overtime_hours", 0) or 0)
            total_hours += hours
            if hours > LEGAL_DAILY_HOURS and overtime + 1e-9 < hours - LEGAL_DAILY_HOURS:
                overtime_gaps.append(
                    f"{day.get('date', 'unknown date')}: {hours:g}h worked, "
                    f"{overtime:g}h overtime logged"
                )
        rules.append(
            _rule(
                "R5",
                "Daily Hours",
                not overtime_gaps,
                "All days within 8 hours or covered by overtime."
                if not overtime_gaps
                else "Unrecorded overtime: " + "; ".join(overtime_gaps),
            )
        )

    # R6 - monthly hours
    if total_hours is None:
        rules.append(
            _rule(
                "R6",
                "Monthly Hours",
                False,
                "Attendance records were not provided.",
            )
        )
    else:
        limit = submission.get("monthly_hour_limit")
        if limit is None:
            period_days = int(attendance.get("period_days", 26))
            limit = LEGAL_DAILY_HOURS * period_days
        limit = float(limit)
        rules.append(
            _rule(
                "R6",
                "Monthly Hours",
                total_hours <= limit + 1e-9,
                f"Logged {total_hours:g} hours; limit is {limit:g} hours "
                f"for status {attendance.get('employment_status', 'live_out')}.",
            )
        )

    # R7 - submission timing
    submitted_at = _parse_submitted_at(
        submission.get("submitted_at", attendance.get("submitted_at"))
    )
    if submitted_at is None:
        rules.append(
            _rule(
                "R7",
                "Submission Timing",
                False,
                "Submission timestamp was not provided or is invalid.",
            )
        )
    else:
        in_window = (
            SUBMISSION_WINDOW_START
            <= submitted_at.time().replace(tzinfo=None)
            < SUBMISSION_WINDOW_END
        )
        rules.append(
            _rule(
                "R7",
                "Submission Timing",
                in_window,
                f"Submitted at {submitted_at.isoformat()}; allowed window is "
                f"05:00-23:00 Philippine time.",
            )
        )

    # R8 - remittance records
    remittances = submission.get("remittances") or {}
    required = []
    if sss["employee_share"] + sss["employer_share"] > 0:
        required.append("sss")
    if philhealth["employee_share"] + philhealth["employer_share"] > 0:
        required.append("philhealth")
    if pagibig["employee_share"] + pagibig["employer_share"] > 0:
        required.append("pagibig")

    missing = [agency for agency in required if not _has_remittance(remittances.get(agency))]
    rules.append(
        _rule(
            "R8",
            "Remittance Record",
            not missing,
            "All computed contributions have remittance records."
            if not missing
            else "Missing remittance record for: " + ", ".join(missing),
        )
    )

    violations = [item["rule"] for item in rules if not item["passed"]]
    return {
        "rule_set": "R1-R8",
        "classification": "PASS" if not violations else "FLAG",
        "violations": violations,
        "rules": rules,
        "minimum_wage": wage_info,
        "computed_contributions": {
            "sss": sss,
            "philhealth": philhealth,
            "pagibig": pagibig,
        },
        "monthly_hours_logged": None if total_hours is None else round(total_hours, 2),
    }


def combine_gate(rule_result: dict, ml_result: dict | None = None) -> dict:
    """Combine the R1-R8 result with the Naive Bayes result.

    A submission passes only when both classifiers pass. If the ML model is
    unavailable, the submission cannot be auto-approved and stays pending.
    """
    violations = rule_result.get("violations", [])
    if violations:
        return {
            "decision": "MANUAL_REVIEW",
            "reason": "statutory_rule_violation",
            "rule_violations": violations,
        }

    if not ml_result or "error" in ml_result:
        return {
            "decision": "PENDING_ML",
            "reason": "naive_bayes_unavailable",
            "detail": "R1-R8 passed, but the Naive Bayes classifier has no trained model.",
        }

    is_anomaly = ml_result.get("is_anomaly", ml_result.get("is_fraud", False))
    probability = ml_result.get(
        "anomaly_probability", ml_result.get("fraud_probability")
    )
    if is_anomaly:
        return {
            "decision": "MANUAL_REVIEW",
            "reason": "naive_bayes_anomaly",
            "anomaly_probability": probability,
        }

    return {
        "decision": "PASS",
        "reason": "both_classifiers_passed",
        "anomaly_probability": probability,
    }
