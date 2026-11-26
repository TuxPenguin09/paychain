import unittest
from datetime import date

from services.rule_engine import (
    combine_gate,
    compute_pagibig,
    compute_philhealth,
    compute_salary,
    compute_sss,
    compute_withholding_tax_monthly,
    evaluate_payroll_submission,
    get_minimum_wage,
    get_minimum_wage_info,
)


CURRENT_RATES = {
    "NCR": 7800,
    "CAR": 6600,
    "I": 6700,
    "II": 6500,
    "III": 6500,
    "IV-A": 7500,
    "IV-B": 7000,
    "V": 6000,
    "VI": 7000,
    "VII": 7500,
    "VIII": 6400,
    "IX": 6000,
    "X": 6500,
    "XI": 6500,
    "XII": 6450,
    "XIII": 6500,
    "BARMM": 5500,
}

AS_OF = date(2026, 11, 26)


def month_days(hours=8.0, overtime=0.0, days=26):
    return [
        {
            "date": f"2026-11-{day:02d}",
            "hours_worked": hours,
            "overtime_hours": overtime,
        }
        for day in range(1, days + 1)
    ]


def compliant_submission(**overrides):
    submission = {
        "monthly_wage": 7800,
        "region": "NCR",
        "as_of": "2026-11-26",
        "sss_deduction": 400,
        "philhealth_deduction": 250,
        "pagibig_deduction": 156,
        "attendance": {
            "days": month_days(),
            "period_days": 26,
            "employment_status": "live_out",
        },
        "submitted_at": "2026-11-03T09:00:00+08:00",
        "remittances": {
            "sss": "SSS-2026-11",
            "philhealth": "PH-2026-11",
            "pagibig": "PI-2026-11",
        },
    }
    submission.update(overrides)
    return submission


class MinimumWageTests(unittest.TestCase):
    def test_all_regions_have_current_rates(self):
        for region, expected in CURRENT_RATES.items():
            with self.subTest(region=region):
                self.assertEqual(get_minimum_wage(region, as_of=AS_OF), expected)

    def test_aliases_resolve(self):
        self.assertEqual(get_minimum_wage("National Capital Region", as_of=AS_OF), 7800)
        self.assertEqual(get_minimum_wage("CALABARZON", as_of=AS_OF), 7500)
        self.assertEqual(get_minimum_wage("Region VII", as_of=AS_OF), 7500)

    def test_area_classes(self):
        self.assertEqual(
            get_minimum_wage("VIII", "cities", as_of=AS_OF), 6400
        )
        self.assertEqual(
            get_minimum_wage("VIII", "other", as_of=AS_OF), 5800
        )
        self.assertEqual(get_minimum_wage("IX", "cities", as_of=AS_OF), 6000)
        self.assertEqual(get_minimum_wage("IX", "other", as_of=AS_OF), 5500)
        # A region with one rate returns it for either area class.
        self.assertEqual(get_minimum_wage("NCR", "other", as_of=AS_OF), 7800)

    def test_effective_dates(self):
        self.assertEqual(get_minimum_wage("IV-A", as_of=date(2026, 10, 25)), 6750)
        self.assertEqual(get_minimum_wage("IV-A", as_of=date(2026, 10, 26)), 7500)
        self.assertEqual(get_minimum_wage("VI", as_of=date(2026, 11, 19)), 6500)
        self.assertEqual(get_minimum_wage("VI", as_of=date(2026, 11, 20)), 7000)
        self.assertEqual(get_minimum_wage("VII", as_of=date(2026, 10, 13)), 7000)
        self.assertEqual(get_minimum_wage("VII", as_of=date(2026, 10, 14)), 7500)
        self.assertEqual(get_minimum_wage("XII", as_of=date(2026, 11, 21)), 6000)
        self.assertEqual(get_minimum_wage("XII", as_of=date(2026, 11, 22)), 6450)

    def test_wage_order_metadata(self):
        info = get_minimum_wage_info("NCR", as_of=AS_OF)
        self.assertEqual(info["wage_order"], "NCR-DW-06")
        self.assertEqual(info["effective_from"], "2026-02-07")

    def test_nir_is_rejected_with_guidance(self):
        with self.assertRaisesRegex(ValueError, "Region VI"):
            get_minimum_wage("NIR", as_of=AS_OF)

    def test_unknown_region_is_rejected(self):
        with self.assertRaises(ValueError):
            get_minimum_wage("Atlantis", as_of=AS_OF)

    def test_no_guessing_before_first_verified_order(self):
        with self.assertRaisesRegex(ValueError, "No verified"):
            get_minimum_wage("NCR", as_of=date(2025, 1, 1))


class ContributionTests(unittest.TestCase):
    def test_sss_uses_500_peso_msc_brackets(self):
        result = compute_sss(7800)
        self.assertEqual(result["msc"], 8000)
        self.assertEqual(result["employee_share"], 400)
        self.assertEqual(result["employer_share"], 800)
        self.assertEqual(result["total"], 1200)

    def test_sss_floor_and_ceiling(self):
        self.assertEqual(compute_sss(3000)["msc"], 5000)
        self.assertEqual(compute_sss(3000)["employee_share"], 0)
        self.assertEqual(compute_sss(3000)["employer_share"], 500)
        self.assertEqual(compute_sss(50000)["msc"], 35000)
        self.assertEqual(compute_sss(50000)["employee_share"], 1750)

    def test_philhealth_income_floor_and_ceiling(self):
        low = compute_philhealth(7800)
        self.assertEqual(low["income_base"], 10000)
        self.assertEqual(low["total_premium"], 500)
        self.assertEqual(low["employee_share"], 250)
        self.assertEqual(low["employer_share"], 250)

        high = compute_philhealth(200000)
        self.assertEqual(high["income_base"], 100000)
        self.assertEqual(high["total_premium"], 5000)
        self.assertEqual(high["employee_share"], 2500)

    def test_philhealth_below_5000_is_employer_paid(self):
        result = compute_philhealth(4500)
        self.assertEqual(result["employee_share"], 0)
        self.assertEqual(result["employer_share"], 500)
        self.assertTrue(result["employer_pays_all"])

    def test_pagibig_uses_10000_fund_salary_cap(self):
        result = compute_pagibig(7800)
        self.assertEqual(result["employee_share"], 156)
        self.assertEqual(result["employer_share"], 156)

        capped = compute_pagibig(20000)
        self.assertEqual(capped["employee_share"], 200)
        self.assertEqual(capped["employer_share"], 200)

    def test_pagibig_below_5000_is_employer_paid(self):
        result = compute_pagibig(4500)
        self.assertEqual(result["employee_share"], 0)
        self.assertEqual(result["employer_share"], 90)

    def test_withholding_tax(self):
        self.assertEqual(compute_withholding_tax_monthly(7800), 0)
        self.assertEqual(compute_withholding_tax_monthly(30000), 1375)

    def test_salary_breakdown(self):
        result = compute_salary(7800, "NCR", pay_date=AS_OF)
        self.assertEqual(result["minimum_wage"], 7800)
        self.assertFalse(result["below_minimum"])
        self.assertEqual(result["employee_statutory_deductions"], 806)
        self.assertEqual(result["withholding_tax"], 0)
        self.assertEqual(result["net_salary"], 6994)
        self.assertEqual(result["employer_statutory_contributions"], 1206)
        self.assertEqual(result["total_employer_cost"], 9006)

    def test_below_minimum_is_flagged(self):
        result = compute_salary(7000, "NCR", pay_date=AS_OF)
        self.assertTrue(result["below_minimum"])
        self.assertFalse(result["compliance"]["minimum_wage_met"])

    def test_authorized_deduction_cap_does_not_touch_statutory(self):
        result = compute_salary(
            7800, "NCR", pay_date=AS_OF, authorized_deductions=2000
        )
        self.assertEqual(result["authorized_deductions"]["applied"], 1560)
        self.assertTrue(result["authorized_deductions"]["exceeded"])
        self.assertEqual(result["employee_statutory_deductions"], 806)
        self.assertEqual(result["net_salary"], 7800 - 806 - 1560)


class RuleBasedClassifierTests(unittest.TestCase):
    def _rules(self, submission):
        result = evaluate_payroll_submission(submission)
        return {item["rule"]: item for item in result["rules"]}, result

    def test_compliant_submission_passes_all_rules(self):
        rules, result = self._rules(compliant_submission())
        self.assertEqual(result["violations"], [])
        self.assertEqual(result["classification"], "PASS")
        for rule_id in ("R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8"):
            self.assertEqual(rules[rule_id]["status"], "PASS", rule_id)

    def test_r1_below_minimum(self):
        rules, result = self._rules(
            compliant_submission(monthly_wage=7799, sss_deduction=400)
        )
        self.assertEqual(rules["R1"]["status"], "FLAG")
        self.assertIn("R1", result["violations"])

    def test_r2_sss_mismatch(self):
        rules, _ = self._rules(compliant_submission(sss_deduction=300))
        self.assertEqual(rules["R2"]["status"], "FLAG")
        rules, _ = self._rules(compliant_submission(sss_deduction=400.75))
        self.assertEqual(rules["R2"]["status"], "PASS")

    def test_r3_philhealth_mismatch(self):
        rules, _ = self._rules(compliant_submission(philhealth_deduction=500))
        self.assertEqual(rules["R3"]["status"], "FLAG")

    def test_r4_pagibig_mismatch(self):
        rules, _ = self._rules(compliant_submission(pagibig_deduction=100))
        self.assertEqual(rules["R4"]["status"], "FLAG")

    def test_missing_deduction_is_flagged(self):
        rules, _ = self._rules(compliant_submission(sss_deduction=None))
        self.assertEqual(rules["R2"]["status"], "FLAG")
        self.assertIn("not declared", rules["R2"]["detail"])

    def test_r5_unrecorded_overtime(self):
        submission = compliant_submission()
        submission["attendance"]["days"][0]["hours_worked"] = 10
        rules, _ = self._rules(submission)
        self.assertEqual(rules["R5"]["status"], "FLAG")

    def test_r5_overtime_recorded(self):
        submission = compliant_submission()
        submission["attendance"]["days"][0].update(
            {"hours_worked": 10, "overtime_hours": 2}
        )
        rules, _ = self._rules(submission)
        self.assertEqual(rules["R5"]["status"], "PASS")

    def test_r6_monthly_hours(self):
        submission = compliant_submission()
        submission["attendance"]["days"] = [
            {"date": f"2026-11-{day:02d}", "hours_worked": 9, "overtime_hours": 1}
            for day in range(1, 24)
        ]  # 207 hours, inside the 208-hour limit
        rules, _ = self._rules(submission)
        self.assertEqual(rules["R6"]["status"], "PASS")

        submission["attendance"]["days"].append(
            {"date": "2026-11-24", "hours_worked": 9, "overtime_hours": 1}
        )  # 216 hours
        rules, _ = self._rules(submission)
        self.assertEqual(rules["R6"]["status"], "FLAG")

    def test_r7_submission_window(self):
        rules, _ = self._rules(
            compliant_submission(submitted_at="2026-11-03T23:00:00+08:00")
        )
        self.assertEqual(rules["R7"]["status"], "FLAG")

        rules, _ = self._rules(
            compliant_submission(submitted_at="2026-11-03T04:59:00+08:00")
        )
        self.assertEqual(rules["R7"]["status"], "FLAG")

        # UTC timestamps are converted to Philippine time.
        rules, _ = self._rules(
            compliant_submission(submitted_at="2026-11-03T01:00:00Z")
        )
        self.assertEqual(rules["R7"]["status"], "PASS")

    def test_r8_missing_remittance(self):
        submission = compliant_submission()
        del submission["remittances"]["philhealth"]
        rules, _ = self._rules(submission)
        self.assertEqual(rules["R8"]["status"], "FLAG")
        self.assertIn("philhealth", rules["R8"]["detail"])

    def test_missing_attendance_flags_r5_and_r6(self):
        submission = compliant_submission()
        del submission["attendance"]
        rules, _ = self._rules(submission)
        self.assertEqual(rules["R5"]["status"], "FLAG")
        self.assertEqual(rules["R6"]["status"], "FLAG")

    def test_region_aware_minimum(self):
        # PHP 6,500 is compliant in Region II but below the NCR minimum.
        submission = compliant_submission(
            monthly_wage=6500,
            region="II",
            sss_deduction=325,
            philhealth_deduction=250,
            pagibig_deduction=130,
        )
        rules, _ = self._rules(submission)
        self.assertEqual(rules["R1"]["status"], "PASS")

        rules, _ = self._rules(compliant_submission(monthly_wage=6500))
        self.assertEqual(rules["R1"]["status"], "FLAG")


class GateTests(unittest.TestCase):
    def setUp(self):
        self.rule_result = evaluate_payroll_submission(compliant_submission())

    def test_rule_violation_requires_manual_review(self):
        failing = evaluate_payroll_submission(
            compliant_submission(monthly_wage=7000)
        )
        gate = combine_gate(failing, {"is_anomaly": False})
        self.assertEqual(gate["decision"], "MANUAL_REVIEW")
        self.assertEqual(gate["reason"], "statutory_rule_violation")

    def test_missing_ml_model_stays_pending(self):
        gate = combine_gate(self.rule_result, {"error": "model not loaded"})
        self.assertEqual(gate["decision"], "PENDING_ML")

    def test_ml_anomaly_requires_manual_review(self):
        gate = combine_gate(
            self.rule_result, {"is_anomaly": True, "anomaly_probability": 0.8}
        )
        self.assertEqual(gate["decision"], "MANUAL_REVIEW")
        self.assertEqual(gate["reason"], "naive_bayes_anomaly")

    def test_both_classifiers_pass(self):
        gate = combine_gate(
            self.rule_result, {"is_anomaly": False, "anomaly_probability": 0.1}
        )
        self.assertEqual(gate["decision"], "PASS")


if __name__ == "__main__":
    unittest.main()
