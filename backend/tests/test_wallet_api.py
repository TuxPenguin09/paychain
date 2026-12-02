import unittest

from app import create_app
from extensions import db


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


ADDRESS_A = "0x00000000000000000000000000000000000000aa"
ADDRESS_B = "0x00000000000000000000000000000000000000bb"
CHECKSUM_A = "0x00000000000000000000000000000000000000AA"
CHECKSUM_B = "0x00000000000000000000000000000000000000bb"


class WalletApiTestCase(unittest.TestCase):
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

    def register(self, email, role="employer"):
        response = self.client.post(
            "/api/auth/register",
            json={
                "email": email,
                "password": "correct-horse-1",
                "role": role,
                "display_name": "Wallet Test",
                "region": "NCR",
                "area_class": "cities",
            },
        )
        self.assertEqual(response.status_code, 201)
        return response.get_json()["token"]

    def put_wallet(self, token, address):
        return self.client.put(
            "/api/wallet", json={"address": address}, headers=auth_header(token)
        )


class WalletAssociationTests(WalletApiTestCase):
    def test_requires_authentication(self):
        self.assertEqual(self.client.get("/api/wallet").status_code, 401)
        self.assertEqual(
            self.client.put("/api/wallet", json={"address": ADDRESS_A}).status_code,
            401,
        )

    def test_wallet_is_missing_before_association(self):
        token = self.register("employer@example.com")
        response = self.client.get("/api/wallet", headers=auth_header(token))
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.get_json()["wallet"])

    def test_associate_and_read_checksummed_address(self):
        token = self.register("employer@example.com")
        created = self.put_wallet(token, ADDRESS_A.lower())
        self.assertEqual(created.status_code, 201)
        wallet = created.get_json()["wallet"]
        self.assertEqual(wallet["address"], CHECKSUM_A)
        self.assertNotIn("private_key", wallet)
        self.assertNotIn("keystore", wallet)

        fetched = self.client.get("/api/wallet", headers=auth_header(token))
        self.assertEqual(fetched.status_code, 200)
        self.assertEqual(fetched.get_json()["wallet"]["address"], CHECKSUM_A)

    def test_update_replaces_own_address(self):
        token = self.register("employer@example.com")
        self.assertEqual(self.put_wallet(token, ADDRESS_A).status_code, 201)
        updated = self.put_wallet(token, ADDRESS_B)
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["wallet"]["address"], CHECKSUM_B)

    def test_invalid_addresses_are_rejected(self):
        token = self.register("employer@example.com")
        for invalid in (
            "not-an-address",
            "0x1234",
            "a" * 64,
            "0x" + "a" * 64,
            "",
        ):
            response = self.put_wallet(token, invalid)
            self.assertEqual(response.status_code, 400, invalid)

    def test_accounts_cannot_see_or_claim_each_other(self):
        first = self.register("first@example.com")
        second = self.register("second@example.com")

        self.assertEqual(self.put_wallet(first, ADDRESS_A).status_code, 201)

        second_wallet = self.client.get("/api/wallet", headers=auth_header(second))
        self.assertEqual(second_wallet.status_code, 200)
        self.assertIsNone(second_wallet.get_json()["wallet"])

        conflict = self.put_wallet(second, ADDRESS_A)
        self.assertEqual(conflict.status_code, 409)

        second_own = self.put_wallet(second, ADDRESS_B)
        self.assertEqual(second_own.status_code, 201)
        self.assertEqual(second_own.get_json()["wallet"]["address"], CHECKSUM_B)

        first_wallet = self.client.get("/api/wallet", headers=auth_header(first))
        self.assertEqual(
            first_wallet.get_json()["wallet"]["address"], CHECKSUM_A
        )

    def test_worker_can_associate_a_public_address(self):
        token = self.register("worker@example.com", role="worker")
        response = self.put_wallet(token, ADDRESS_B)
        self.assertEqual(response.status_code, 201)

    def test_private_key_material_is_never_echoed(self):
        token = self.register("employer@example.com")
        response = self.put_wallet(token, ADDRESS_A)
        body = response.get_json()
        serialized = str(body).lower()
        self.assertNotIn("private", serialized)
        self.assertNotIn("mnemonic", serialized)
        self.assertNotIn("keystore", serialized)


if __name__ == "__main__":
    unittest.main()
