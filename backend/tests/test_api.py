import unittest

from app import create_app


def month_days(hours=8.0, overtime=0.0, days=26):
    return [
        {
            "date": f"2026-11-{day:02d}",
            "hours_worked": hours,
            "overtime_hours": overtime,
        }
        for day in range(1, days + 1)
    ]


def payout_submission(**overrides):
    submission = {
        "monthly_wage": 7800,
        "region": "NCR",
        "to_address": "0x0000000000000000000000000000000000000001",
        "as_of": "2026-11-26",
        "sss_deduction": 400,
        "philhealth_deduction": 250,
        "pagibig_deduction": 156,
        "attendance": {"days": month_days(), "period_days": 26},
        "submitted_at": "2026-11-03T09:00:00+08:00",
        "remittances": {
            "sss": "SSS-1",
            "philhealth": "PH-1",
            "pagibig": "PI-1",
        },
    }
    submission.update(overrides)
    return submission


class ApiTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            }
        )
        cls.client = cls.app.test_client()

    def test_health(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["status"], "ok")

    def test_compute_salary(self):
        response = self.client.post(
            "/api/ml/compute-salary",
            json={"monthly_wage": 7800, "region": "NCR"},
        )
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertEqual(body["minimum_wage"], 7800)
        self.assertEqual(body["net_salary"], 6994)
        self.assertFalse(body["below_minimum"])

    def test_compute_salary_rejects_unknown_region(self):
        response = self.client.post(
            "/api/ml/compute-salary",
            json={"monthly_wage": 7800, "region": "Atlantis"},
        )
        self.assertEqual(response.status_code, 400)

    def test_minimum_wage_lookup(self):
        response = self.client.get(
            "/api/ml/minimum-wage?region=IV-A&as_of=2026-10-26"
        )
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertEqual(body["monthly"], 7500)
        self.assertEqual(body["wage_order"], "RB-IVA-DW-06")

    def test_evaluate_rules(self):
        response = self.client.post(
            "/api/ml/evaluate-rules",
            json={
                "monthly_wage": 7800,
                "region": "NCR",
                "as_of": "2026-11-26",
                "sss_deduction": 400,
                "philhealth_deduction": 250,
                "pagibig_deduction": 156,
                "attendance": {
                    "days": [
                        {
                            "date": "2026-11-03",
                            "hours_worked": 8,
                            "overtime_hours": 0,
                        }
                    ],
                    "period_days": 26,
                },
                "submitted_at": "2026-11-03T09:00:00+08:00",
                "remittances": {
                    "sss": "SSS-1",
                    "philhealth": "PH-1",
                    "pagibig": "PI-1",
                },
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["classification"], "PASS")

    def test_validate_payout_approves_compliant_submission(self):
        response = self.client.post(
            "/api/ml/validate-payout",
            json=payout_submission(),
        )
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertTrue(body["approved"])
        self.assertEqual(body["decision"], "PASS")
        self.assertEqual(body["rule_evaluation"]["classification"], "PASS")
        self.assertFalse(body["ml_evaluation"]["is_anomaly"])

    def test_validate_payout_sends_sparse_attendance_to_review(self):
        response = self.client.post(
            "/api/ml/validate-payout",
            json=payout_submission(
                attendance={
                    "days": month_days(hours=8.0, days=1),
                    "period_days": 26,
                }
            ),
        )
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertFalse(body["approved"])
        self.assertEqual(body["decision"], "MANUAL_REVIEW")
        self.assertEqual(body["gate"]["reason"], "naive_bayes_anomaly")

    def test_validate_payout_requires_to_address(self):
        response = self.client.post(
            "/api/ml/validate-payout",
            json={"monthly_wage": 7800, "region": "NCR"},
        )
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
