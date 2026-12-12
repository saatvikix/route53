
import unittest

from pydantic import ValidationError

from app.modules.hosted_zones.schemas import HostedZoneCreate
from app.modules.dns_records.schemas import (
    RecordCreate,
    RecordUpdate,
    RecordBatchCreate,
    RecordProtectionUpdate,
)
from app.modules.tags.schemas import TagCreate
from app.modules.auth.schemas import (
    LoginRequest,
    SignupRequest,
)


class TestSchemas(unittest.TestCase):

    def test_hosted_zone_creation(self):
        zone = HostedZoneCreate(domain_name="Example.COM.")

        self.assertEqual(zone.domain_name, "example.com")
        self.assertEqual(zone.tier.value, "standard")
        self.assertEqual(zone.zone_type.value, "public")

    def test_invalid_domain(self):
        with self.assertRaises(ValidationError):
            HostedZoneCreate(
                domain_name="https://example.com"
            )

    def test_duplicate_tags(self):
        with self.assertRaises(ValidationError):
            HostedZoneCreate(
                domain_name="example.com",
                tags=[
                    {"key": "Project", "value": "One"},
                    {"key": "Project", "value": "Two"},
                ],
            )

    def test_normal_record(self):
        record = RecordCreate(
            record_name="www",
            record_type="A",
            values=["192.0.2.10"],
        )

        self.assertEqual(record.ttl, 300)
        self.assertFalse(record.is_alias)

    def test_invalid_ipv4(self):
        with self.assertRaises(ValidationError):
            RecordCreate(
                record_type="A",
                values=["999.999.999.999"],
            )

    def test_invalid_ipv6(self):
        with self.assertRaises(ValidationError):
            RecordCreate(
                record_type="AAAA",
                values=["192.0.2.10"],
            )

    def test_negative_ttl(self):
        with self.assertRaises(ValidationError):
            RecordCreate(
                record_type="A",
                values=["192.0.2.10"],
                ttl=-100,
            )

    def test_alias_record(self):
        record = RecordCreate(
            record_name="www",
            record_type="A",
            is_alias=True,
            alias_target="demo-lb.example.net",
        )

        self.assertIsNone(record.ttl)
        self.assertIsNone(record.values)

    def test_invalid_alias_record(self):
        with self.assertRaises(ValidationError):
            RecordCreate(
                record_type="A",
                is_alias=True,
                alias_target="demo.example.net",
                ttl=300,
            )

    def test_weighted_routing(self):
        record = RecordCreate(
            record_type="A",
            values=["192.0.2.10"],
            routing_policy="weighted",
            differentiator="server-1",
            routing_config={"weight": 100},
        )

        self.assertEqual(record.routing_config["weight"], 100)

    def test_invalid_weight(self):
        with self.assertRaises(ValidationError):
            RecordCreate(
                record_type="A",
                values=["192.0.2.10"],
                routing_policy="weighted",
                differentiator="server-1",
                routing_config={"weight": 500},
            )

    def test_batch_creation(self):
        batch = RecordBatchCreate(
            records=[
                {
                    "record_type": "A",
                    "values": ["192.0.2.10"],
                },
                {
                    "record_type": "AAAA",
                    "values": ["2001:db8::1"],
                },
            ]
        )

        self.assertEqual(len(batch.records), 2)

    def test_partial_update(self):
        update = RecordUpdate(ttl=600)

        self.assertEqual(
            update.model_dump(exclude_unset=True),
            {"ttl": 600},
        )

    def test_invalid_null_update(self):
        with self.assertRaises(ValidationError):
            RecordUpdate(record_type=None)

    def test_record_protection(self):
        protection = RecordProtectionUpdate(
            is_protected=False,
            protection_comment="Old comment",
        )

        self.assertIsNone(protection.protection_comment)

    def test_empty_tag_key(self):
        with self.assertRaises(ValidationError):
            TagCreate(key="   ")

    def test_empty_login(self):
        with self.assertRaises(ValidationError):
            LoginRequest(account_name="   ")

    def test_valid_login(self):

        login = LoginRequest(
            email="USER@EXAMPLE.COM",
            password="TestPassword123!",
        )

        self.assertEqual(
            login.email,
            "user@example.com",
        )

        self.assertEqual(
            login.password,
            "TestPassword123!",
        )


    def test_invalid_login_email(self):

        with self.assertRaises(ValidationError):

            LoginRequest(
                email="invalid-email",
                password="TestPassword123!",
            )


    def test_empty_password(self):

        with self.assertRaises(ValidationError):

            LoginRequest(
                email="user@example.com",
                password="",
            )


    def test_valid_signup(self):

        user = SignupRequest(
            email="USER@EXAMPLE.COM",
            account_name=" Example Account ",
            password="TestPassword123!",
        )

        self.assertEqual(
            user.email,
            "user@example.com",
        )

        self.assertEqual(
            user.account_name,
            "Example Account",
        )


    def test_short_signup_password(self):

        with self.assertRaises(ValidationError):

            SignupRequest(
                email="user@example.com",
                account_name="Example Account",
                password="123",
            )


if __name__ == "__main__":
    unittest.main()
