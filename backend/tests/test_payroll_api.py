import unittest

from app import create_app
from extensions import db


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


class PayrollApiTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            }
        )
        cls.context = cls.app.app_context()
        cls.context.push()
        cls.client = cls.app.test_client()

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        cls.context.pop()

    def setUp(self):
        db.drop_all()
        db.create_all()

    def tearDown(self):
        db.session.remove()

    def register(self, email, role="employer", display_name="Test User", **extra):
        payload = {
            "email": email,
            "password": "correct-horse-1",
            "role": role,
            "display_name": display_name,
            "region": "NCR",
            "area_class": "cities",
        }
        payload.update(extra)
        return self.client.post("/api/auth/register", json=payload)

    def login(self, email, password="correct-horse-1"):
        return self.client.post(
            "/api/auth/login", json={"email": email, "password": password}
        )

    def employer_token(self):
        response = self.register("employer@example.com")
        self.assertEqual(response.status_code, 201)
        return response.get_json()["token"]

    def create_employee(self, token, **overrides):
        payload = {
            "display_name": "Maria Santos",
            "region": "NCR",
            "area_class": "cities",
            "monthly_wage": 7800,
            "employment_status": "live_out",
        }
        payload.update(overrides)
        return self.client.post(
            "/api/employees", json=payload, headers=auth_header(token)
        )

    def payroll_payload(self, employee_id, **overrides):
        payload = {
            "employee_id": employee_id,
            "period_start": "2026-11-01",
            "period_end": "2026-11-26",
            "days_in_period": 26,
            "hours_per_day": 8,
            "submitted_at": "2026-11-03T09:00:00+08:00",
            "remittances": {
                "sss": "SSS-2026-11",
                "philhealth": "PH-2026-11",
                "pagibig": "PI-2026-11",
            },
        }
        payload.update(overrides)
        return payload


class AuthTests(PayrollApiTestCase):
    def test_employer_registration_returns_token_and_profile(self):
        response = self.register("owner@example.com")
        self.assertEqual(response.status_code, 201)
        body = response.get_json()
        self.assertTrue(body["token"])
        self.assertEqual(body["user"]["role"], "employer")
        self.assertEqual(body["employer_profile"]["region"], "NCR")

    def test_duplicate_email_is_rejected(self):
        self.assertEqual(self.register("dup@example.com").status_code, 201)
        self.assertEqual(self.register("dup@example.com").status_code, 409)

    def test_weak_password_is_rejected(self):
        response = self.register("weak@example.com", password="short")
        self.assertEqual(response.status_code, 400)

    def test_admin_role_cannot_self_register(self):
        response = self.register("admin@example.com", role="admin")
        self.assertEqual(response.status_code, 400)
        self.assertIn("employer", response.get_json()["error"])

    def test_login_and_me(self):
        self.register("login@example.com")
        response = self.login("login@example.com")
        self.assertEqual(response.status_code, 200)
        token = response.get_json()["token"]

        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        me = self.client.get("/api/auth/me", headers=auth_header(token))
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.get_json()["user"]["email"], "login@example.com")

    def test_bad_password_is_rejected(self):
        self.register("bad@example.com")
        response = self.login("bad@example.com", password="wrong-password")
        self.assertEqual(response.status_code, 401)


class EmployeeTests(PayrollApiTestCase):
    def test_employer_creates_and_lists_employee(self):
        token = self.employer_token()
        created = self.create_employee(token)
        self.assertEqual(created.status_code, 201)
        employee = created.get_json()["employee"]
        self.assertEqual(len(employee["employee_code"]), 8)
        self.assertIsNone(employee["linked_user_id"])

        listed = self.client.get("/api/employees", headers=auth_header(token))
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.get_json()["employees"]), 1)

    def test_employee_wallet_address_is_validated_and_checksummed(self):
        token = self.employer_token()
        created = self.create_employee(
            token, wallet_address="0x00000000000000000000000000000000000000aa"
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(
            created.get_json()["employee"]["wallet_address"],
            "0x00000000000000000000000000000000000000AA",
        )

        invalid = self.create_employee(token, wallet_address="not-an-address")
        self.assertEqual(invalid.status_code, 400)

        employee = created.get_json()["employee"]
        patched = self.client.patch(
            f"/api/employees/{employee['id']}",
            json={"wallet_address": "0x" + "a" * 64},
            headers=auth_header(token),
        )
        self.assertEqual(patched.status_code, 400)

    def test_worker_cannot_create_employee(self):
        response = self.register("worker@example.com", role="worker")
        token = response.get_json()["token"]
        created = self.create_employee(token)
        self.assertEqual(created.status_code, 403)

    def test_worker_links_with_employee_code(self):
        employer_token = self.employer_token()
        employee = self.create_employee(employer_token).get_json()["employee"]

        response = self.register(
            "worker@example.com",
            role="worker",
            employee_code=employee["employee_code"],
        )
        self.assertEqual(response.status_code, 201)
        body = response.get_json()
        self.assertEqual(
            body["employee_profile"]["id"], employee["id"]
        )
        self.assertEqual(
            body["employee_profile"]["linked_user_id"], body["user"]["id"]
        )

    def test_linking_an_unknown_code_is_rejected(self):
        response = self.register(
            "worker@example.com", role="worker", employee_code="NOPE1234"
        )
        self.assertEqual(response.status_code, 400)


class PayrollRunTests(PayrollApiTestCase):
    def test_compliant_run_passes_and_is_not_released(self):
        token = self.employer_token()
        employee = self.create_employee(token).get_json()["employee"]

        response = self.client.post(
            "/api/payroll-runs",
            json=self.payroll_payload(employee["id"]),
            headers=auth_header(token),
        )
        self.assertEqual(response.status_code, 201)
        run = response.get_json()["payroll_run"]
        self.assertEqual(run["decision"], "PASS")
        self.assertEqual(run["status"], "APPROVED_PENDING_RELEASE")
        self.assertEqual(run["net_salary"], 6994.0)
        self.assertFalse(run["snapshot"]["release"]["executed"])
        self.assertEqual(run["snapshot"]["rule_evaluation"]["violations"], [])

    def test_missing_remittance_sends_run_to_manual_review(self):
        token = self.employer_token()
        employee = self.create_employee(token).get_json()["employee"]

        response = self.client.post(
            "/api/payroll-runs",
            json=self.payroll_payload(employee["id"], remittances={}),
            headers=auth_header(token),
        )
        self.assertEqual(response.status_code, 201)
        run = response.get_json()["payroll_run"]
        self.assertEqual(run["decision"], "MANUAL_REVIEW")
        self.assertEqual(run["status"], "MANUAL_REVIEW")
        self.assertIn("R8", run["snapshot"]["rule_evaluation"]["violations"])

    def test_below_minimum_wage_is_flagged(self):
        token = self.employer_token()
        employee = self.create_employee(token, monthly_wage=5000).get_json()[
            "employee"
        ]

        response = self.client.post(
            "/api/payroll-runs",
            json=self.payroll_payload(employee["id"]),
            headers=auth_header(token),
        )
        self.assertEqual(response.status_code, 201)
        run = response.get_json()["payroll_run"]
        self.assertEqual(run["decision"], "MANUAL_REVIEW")
        self.assertIn("R1", run["snapshot"]["rule_evaluation"]["violations"])

    def test_worker_sees_own_run_only(self):
        employer_token = self.employer_token()
        first = self.create_employee(employer_token).get_json()["employee"]
        second = self.create_employee(
            employer_token, display_name="Second Worker"
        ).get_json()["employee"]

        first_run = self.client.post(
            "/api/payroll-runs",
            json=self.payroll_payload(first["id"]),
            headers=auth_header(employer_token),
        ).get_json()["payroll_run"]
        second_run = self.client.post(
            "/api/payroll-runs",
            json=self.payroll_payload(second["id"]),
            headers=auth_header(employer_token),
        ).get_json()["payroll_run"]

        worker = self.register(
            "worker@example.com",
            role="worker",
            employee_code=first["employee_code"],
        )
        worker_token = worker.get_json()["token"]

        listed = self.client.get(
            "/api/payroll-runs", headers=auth_header(worker_token)
        )
        self.assertEqual(listed.status_code, 200)
        ids = [run["id"] for run in listed.get_json()["payroll_runs"]]
        self.assertEqual(ids, [first_run["id"]])

        own = self.client.get(
            f"/api/payroll-runs/{first_run['id']}",
            headers=auth_header(worker_token),
        )
        self.assertEqual(own.status_code, 200)

        other = self.client.get(
            f"/api/payroll-runs/{second_run['id']}",
            headers=auth_header(worker_token),
        )
        self.assertEqual(other.status_code, 403)

    def test_other_employer_cannot_read_run(self):
        first_token = self.employer_token()
        employee = self.create_employee(first_token).get_json()["employee"]
        run = self.client.post(
            "/api/payroll-runs",
            json=self.payroll_payload(employee["id"]),
            headers=auth_header(first_token),
        ).get_json()["payroll_run"]

        second = self.register("other@example.com")
        second_token = second.get_json()["token"]
        response = self.client.get(
            f"/api/payroll-runs/{run['id']}", headers=auth_header(second_token)
        )
        self.assertEqual(response.status_code, 403)

    def test_requires_authentication(self):
        response = self.client.get("/api/payroll-runs")
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
