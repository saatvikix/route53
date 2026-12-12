
import os
import tempfile
import unittest

from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.core.database import init_db, make_engine
from app.core.security import verify_password
from app.main import app
from app.modules.auth.models import User


class AuthAPITests(unittest.TestCase):

    def setUp(self):

        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)

        self.url = 'sqlite:///' + (
            Path(self.tmp.name) / 'test.db'
        ).as_posix()

        self.engine = make_engine(self.url)
        self.addCleanup(self.engine.dispose)

        self.sessions = sessionmaker(
            bind=self.engine,
            expire_on_commit=False,
        )

        # Disable optional seeding.
        env_patch = patch.dict(
            os.environ,
            {
                "SEED_ACCOUNT_EMAIL": "",
                "SEED_ACCOUNT_PASSWORD": "",
            },
        )

        env_patch.start()
        self.addCleanup(env_patch.stop)

        for target, value in (
            ('app.main.engine', self.engine),

            (
                'app.main.init_db',
                lambda: init_db(self.engine),
            ),

            (
                'app.core.seed.SessionLocal',
                self.sessions,
            ),

            (
                'app.core.dependencies.SessionLocal',
                self.sessions,
            ),
        ):

            p = patch(target, value)
            p.start()
            self.addCleanup(p.stop)

        self.client = TestClient(app)

        self.client.__enter__()

        self.addCleanup(
            self.client.__exit__,
            None,
            None,
            None,
        )


    def signup(
        self,
        email="user@example.com",
        name="Example Account",
        password="TestPassword123!",
    ):

        return self.client.post(
            "/api/auth/signup",
            json={
                "email": email,
                "account_name": name,
                "password": password,
            },
        )


    def login(
        self,
        email="user@example.com",
        password="TestPassword123!",
    ):

        return self.client.post(
            "/api/auth/login",
            json={
                "email": email,
                "password": password,
            },
        )


    def test_signup_and_password_hashing(self):

        response = self.signup()

        self.assertEqual(
            response.status_code,
            201,
            response.text,
        )

        data = response.json()

        self.assertEqual(
            data["email"],
            "user@example.com",
        )

        self.assertEqual(
            data["account_name"],
            "Example Account",
        )

        self.assertRegex(
            data["account_id"],
            r"^\d{12}$",
        )

        self.assertNotIn(
            "password_hash",
            data,
        )

        self.assertNotIn(
            "password",
            data,
        )

        with self.sessions() as db:

            user = db.scalar(
                select(User).where(
                    User.email == "user@example.com"
                )
            )

            self.assertIsNotNone(user)

            self.assertNotEqual(
                user.password_hash,
                "TestPassword123!",
            )

            self.assertTrue(
                verify_password(
                    "TestPassword123!",
                    user.password_hash,
                )
            )


    def test_duplicate_email(self):

        self.assertEqual(
            self.signup().status_code,
            201,
        )

        response = self.signup(
            email="USER@EXAMPLE.COM",
        )

        self.assertEqual(
            response.status_code,
            409,
        )


    def test_invalid_login(self):

        self.signup()

        self.assertEqual(
            self.login(
                password="WrongPassword"
            ).status_code,
            401,
        )

        self.assertEqual(
            self.login(
                email="unknown@example.com"
            ).status_code,
            401,
        )


    def test_login_and_session(self):

        created = self.signup().json()

        response = self.login(
            email="USER@EXAMPLE.COM",
        )

        self.assertEqual(
            response.status_code,
            200,
            response.text,
        )

        current = self.client.get(
            "/api/auth/me"
        )

        self.assertEqual(
            current.status_code,
            200,
        )

        self.assertEqual(
            current.json()["id"],
            created["id"],
        )

        zones = self.client.get(
            "/api/zones"
        )

        self.assertEqual(
            zones.status_code,
            200,
        )

        self.assertEqual(
            zones.json()["total"],
            0,
        )


    def test_unauthenticated_requests(self):

        for path in (
            "/api/auth/me",
            "/api/zones",
        ):

            with self.subTest(path=path):

                response = self.client.get(path)

                self.assertEqual(
                    response.status_code,
                    401,
                )


    def test_logout(self):

        self.signup()
        self.login()

        response = self.client.post(
            "/api/auth/logout"
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            self.client.get(
                "/api/auth/me"
            ).status_code,
            401,
        )

        self.assertEqual(
            self.client.get(
                "/api/zones"
            ).status_code,
            401,
        )


    def test_resource_isolation(self):

        # First account
        self.signup()
        self.login()

        response = self.client.post(
            "/api/zones",
            json={
                "domain_name": "first.example",
            },
        )

        self.assertEqual(
            response.status_code,
            201,
            response.text,
        )

        zone_id = response.json()["id"]

        zone_path = "/api/zones/" + zone_id

        # Default DNS records
        records = self.client.get(
            zone_path + "/records"
        )

        self.assertEqual(
            records.status_code,
            200,
        )

        self.assertEqual(
            records.json()["total"],
            2,
        )

        # Create an additional record
        created_record = self.client.post(
            zone_path + "/records",
            json={
                "record_name": "www",
                "record_type": "A",
                "values": ["192.0.2.10"],
            },
        )

        self.assertEqual(
            created_record.status_code,
            201,
            created_record.text,
        )

        # Switch to the second account
        self.client.post("/api/auth/logout")

        self.assertEqual(
            self.signup(
                email="second@example.com",
                name="Second Account",
            ).status_code,
            201,
        )

        self.assertEqual(
            self.login(
                email="second@example.com",
            ).status_code,
            200,
        )

        zones = self.client.get("/api/zones")

        self.assertEqual(
            zones.json()["total"],
            0,
        )

        # Second account cannot access first account's zone.
        for path in (
            zone_path,
            zone_path + "/records",
            zone_path + "/tags",
            zone_path + "/changes",
        ):

            with self.subTest(path=path):

                self.assertEqual(
                    self.client.get(path).status_code,
                    404,
                )

        self.assertEqual(
            self.client.patch(
                zone_path,
                json={
                    "description": "Unauthorized edit"
                },
            ).status_code,
            404,
        )

        self.assertEqual(
            self.client.delete(
                zone_path
            ).status_code,
            404,
        )

        # Return to the first account.
        self.client.post("/api/auth/logout")

        self.assertEqual(
            self.login().status_code,
            200,
        )

        zones = self.client.get("/api/zones")

        self.assertEqual(
            zones.json()["total"],
            1,
        )

        records = self.client.get(
            zone_path + "/records"
        )

        self.assertEqual(
            records.json()["total"],
            3,
        )


if __name__ == "__main__":

    unittest.main()
