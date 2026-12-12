import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import sessionmaker

from app.core.database import init_db, make_engine
from app.main import app
from app.modules.change_history.models import ChangeHistory
from app.modules.dns_records.models import DNSRecord


class DNSRecordAPITests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.engine = make_engine(
            "sqlite:///" + (Path(temporary.name) / "records.db").as_posix()
        )
        self.addCleanup(self.engine.dispose)
        self.sessions = sessionmaker(bind=self.engine, expire_on_commit=False)
        for target, value in (
            ("app.main.engine", self.engine),
            ("app.main.init_db", lambda: init_db(self.engine)),
            ("app.core.dependencies.SessionLocal", self.sessions),
            ("app.core.seed.SessionLocal", self.sessions),
        ):
            replacement = patch(target, value)
            replacement.start()
            self.addCleanup(replacement.stop)
        environment = patch.dict(os.environ, {
            "SEED_ACCOUNT_EMAIL": "", "SEED_ACCOUNT_PASSWORD": "",
        })
        environment.start()
        self.addCleanup(environment.stop)
        self.client = TestClient(app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)
        self.sign_in("owner@example.com")
        zone = self.client.post("/api/zones", json={"domain_name": "example.com"})
        self.assertEqual(zone.status_code, 201, zone.text)
        self.zone_path = "/api/zones/" + zone.json()["id"]
        self.records_path = self.zone_path + "/records"

    def sign_in(self, email):
        credentials = {"email": email, "password": "RecordTests123!"}
        response = self.client.post("/api/auth/signup", json={
            **credentials, "account_name": "Record tests",
        })
        self.assertEqual(response.status_code, 201, response.text)
        response = self.client.post("/api/auth/login", json=credentials)
        self.assertEqual(response.status_code, 200, response.text)

    def record_data(self, name="www", **fields):
        return {
            "record_name": name, "record_type": "A",
            "values": ["192.0.2.10"], **fields,
        }

    def create_record(self, name="www", **fields):
        response = self.client.post(self.records_path, json=self.record_data(name, **fields))
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def upgrade(self):
        response = self.client.patch(self.zone_path, json={"tier": "advanced"})
        self.assertEqual(response.status_code, 200, response.text)

    def history(self):
        response = self.client.get(self.zone_path + "/changes", params={"page_size": 100})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["items"]

    def counts(self):
        with self.sessions() as db:
            return tuple(db.scalar(select(func.count()).select_from(model))
                         for model in (DNSRecord, ChangeHistory))

    def test_create_normalizes_supported_name_forms(self):
        cases = [
            ("", "example.com"), ("@", "example.com"),
            ("  WWW  ", "www.example.com"),
            ("Api.Example.COM", "api.example.com"),
            ("Mail.Example.COM.", "mail.example.com"),
            ("*", "*.example.com"),
            ("*.EDGE.Example.COM.", "*.edge.example.com"),
        ]
        for name, expected in cases:
            with self.subTest(name=name):
                record = self.create_record(name)
                self.assertEqual(record["record_name"], expected)
                path = self.records_path + "/" + record["id"]
                self.assertEqual(self.client.get(path).json()["record_name"], expected)
                self.assertEqual(self.client.delete(path).status_code, 204)

    def test_create_rejects_absolute_names_outside_zone(self):
        before = self.counts()
        for name in ("outside.example.net.", "notexample.com.", "example.com.evil."):
            with self.subTest(name=name):
                response = self.client.post(self.records_path, json=self.record_data(name))
                self.assertEqual(response.status_code, 422, response.text)
        self.assertEqual(self.counts(), before)

    def test_batch_normalizes_names_and_rejects_outside_absolute_name(self):
        response = self.client.post(self.records_path + "/batch", json={"records": [
            self.record_data("@"), self.record_data("WWW.Example.COM."),
            self.record_data("*.edge"),
        ]})
        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual([item["record_name"] for item in response.json()], [
            "example.com", "www.example.com", "*.edge.example.com",
        ])
        before = self.counts()
        response = self.client.post(self.records_path + "/batch", json={"records": [
            self.record_data("good"), self.record_data("outside.example.net."),
        ]})
        self.assertEqual(response.status_code, 422, response.text)
        self.assertEqual(self.counts(), before)

    def test_update_normalizes_names_and_persists_fields(self):
        record = self.create_record()
        path = self.records_path + "/" + record["id"]
        for name, expected in (
            ("", "example.com"), ("@", "example.com"),
            ("Relative", "relative.example.com"),
            ("API.Example.COM", "api.example.com"),
            ("*.Example.COM.", "*.example.com"),
        ):
            with self.subTest(name=name):
                response = self.client.patch(path, json={
                    "record_name": name, "ttl": 600, "values": ["192.0.2.20"],
                })
                self.assertEqual(response.status_code, 200, response.text)
                saved = self.client.get(path).json()
                self.assertEqual(saved["record_name"], expected)
                self.assertEqual(saved["ttl"], 600)
                self.assertEqual(saved["values"], ["192.0.2.20"])
        response = self.client.patch(path, json={"record_name": "outside.example.net."})
        self.assertEqual(response.status_code, 422, response.text)
        with self.sessions() as db:
            saved = db.get(DNSRecord, record["id"])
            self.assertEqual(saved.record_name, "*.example.com")
            self.assertEqual(saved.values, ["192.0.2.20"])

    def test_invalid_partial_updates_preserve_record_and_history(self):
        self.upgrade()
        record = self.create_record()
        path = self.records_path + "/" + record["id"]
        before = self.counts()
        for fields in (
            {"record_type": None}, {"record_name": None}, {"ttl": -1},
            {"values": []}, {"values": ["invalid-ip"]},
            {"is_alias": True}, {"routing_policy": "weighted"},
            {"alias_target": "target.example.net"},
        ):
            with self.subTest(fields=fields):
                response = self.client.patch(path, json=fields)
                self.assertEqual(response.status_code, 422, response.text)
                self.assertEqual(self.client.get(path).json(), record)
                self.assertEqual(self.counts(), before)

    def test_protection_blocks_writes_and_clears_comment_when_disabled(self):
        record = self.create_record(is_protected=True, protection_comment="Keep")
        path = self.records_path + "/" + record["id"]
        self.assertEqual(self.client.patch(path, json={"ttl": 600}).status_code, 409)
        self.assertEqual(self.client.delete(path).status_code, 409)
        self.assertEqual(self.client.get(path).json(), record)
        response = self.client.patch(path + "/protection", json={
            "is_protected": False, "protection_comment": "Discard this",
        })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIsNone(response.json()["protection_comment"])
        self.assertFalse(response.json()["is_protected"])
        self.assertEqual(self.client.patch(path, json={"ttl": 600}).status_code, 200)
        response = self.client.patch(path + "/protection", json={
            "is_protected": True, "protection_comment": "Re-enabled",
        })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["protection_comment"], "Re-enabled")
        self.assertEqual(self.client.delete(path).status_code, 409)
        self.assertEqual(self.client.patch(path + "/protection", json={
            "is_protected": False,
        }).status_code, 200)
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertEqual(self.client.get(path).status_code, 404)

    def test_default_records_keep_identity_and_cannot_be_deleted(self):
        defaults = self.client.get(self.records_path).json()["items"]
        self.assertEqual({item["record_type"] for item in defaults}, {"NS", "SOA"})
        for record in defaults:
            with self.subTest(record_type=record["record_type"]):
                path = self.records_path + "/" + record["id"]
                response = self.client.patch(path, json={"ttl": 1200})
                self.assertEqual(response.status_code, 200, response.text)
                response = self.client.patch(path, json={"record_name": "renamed"})
                expected_status = 422 if record["record_type"] == "SOA" else 409
                self.assertEqual(response.status_code, expected_status, response.text)
                response = self.client.patch(path, json={
                    "record_type": "TXT", "values": ['"changed"'],
                })
                self.assertEqual(response.status_code, 409, response.text)
                self.assertEqual(self.client.delete(path).status_code, 409)
                saved = self.client.get(path).json()
                self.assertEqual(saved["record_name"], "example.com")
                self.assertEqual(saved["record_type"], record["record_type"])
                self.assertEqual(saved["ttl"], 1200)

    def test_duplicate_cname_and_policy_conflicts(self):
        self.create_record()
        weighted = {"routing_policy": "weighted", "differentiator": "one",
                    "routing_config": {"weight": 10}}
        for fields in ({}, {"record_type": "CNAME", "values": ["target.example.net."]}, weighted):
            response = self.client.post(self.records_path, json=self.record_data(**fields))
            self.assertEqual(response.status_code, 409, response.text)
        self.create_record("alias", record_type="CNAME", values=["target.example.net."])
        response = self.client.post(self.records_path, json=self.record_data("alias"))
        self.assertEqual(response.status_code, 409, response.text)
        self.create_record("weighted", **weighted)
        response = self.client.post(self.records_path, json=self.record_data("weighted", **weighted))
        self.assertEqual(response.status_code, 409, response.text)
        self.create_record("weighted", **{**weighted, "differentiator": "two"})
        response = self.client.post(self.records_path, json=self.record_data("weighted"))
        self.assertEqual(response.status_code, 409, response.text)
        editable = self.create_record("editable")
        response = self.client.patch(self.records_path + "/" + editable["id"], json={"record_name": "www"})
        self.assertEqual(response.status_code, 409, response.text)

    def test_batch_conflict_rolls_back_records_and_history(self):
        self.upgrade()
        before = self.counts()
        response = self.client.post(self.records_path + "/batch", json={"records": [
            self.record_data("duplicate"), self.record_data("duplicate"),
        ]})
        self.assertEqual(response.status_code, 409, response.text)
        self.assertEqual(self.counts(), before)
        self.assertEqual(self.client.get(self.records_path).json()["total"], 2)

    def test_alias_and_routing_updates_preserve_configuration(self):
        record = self.create_record("alias", is_alias=True, values=None, alias_target="demo.example.net",
                                    alias_endpoint_type="load_balancer", alias_region="ap-south-1",
                                    evaluate_target_health=True)
        path = self.records_path + "/" + record["id"]
        response = self.client.patch(path, json={"alias_target": "new.example.net"})
        self.assertEqual(response.status_code, 200, response.text)
        saved = self.client.get(path).json()
        self.assertEqual(saved["alias_target"], "new.example.net")
        self.assertEqual(saved["alias_region"], "ap-south-1")
        self.assertTrue(saved["evaluate_target_health"])
        self.assertIsNone(saved["values"])
        self.assertIsNone(saved["ttl"])
        response = self.client.patch(path, json={
            "routing_policy": "weighted", "differentiator": "primary",
            "routing_config": {"weight": 70, "custom": "preserved"},
        })
        self.assertEqual(response.status_code, 200, response.text)
        response = self.client.patch(path, json={"health_check_id": "health-demo"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["routing_config"], {"weight": 70, "custom": "preserved"})
        response = self.client.patch(path, json={
            "routing_policy": "failover", "routing_config": {"role": "PRIMARY"},
        })
        self.assertEqual(response.status_code, 200, response.text)

    def test_cross_account_child_resource_mutations_are_rejected(self):
        self.upgrade()
        record = self.create_record()
        tag_response = self.client.post(self.zone_path + "/tags", json={"key": "owner"})
        self.assertEqual(tag_response.status_code, 201, tag_response.text)
        tag_path = self.zone_path + "/tags/" + tag_response.json()["id"]
        record_path = self.records_path + "/" + record["id"]
        before = self.counts()
        self.sign_in("other@example.com")
        for method, path, body in (
            ("GET", record_path, None),
            ("POST", self.records_path, self.record_data("unauthorized")),
            ("POST", self.records_path + "/batch", {"records": [self.record_data("batch")]}),
            ("PATCH", record_path, {"ttl": 600}),
            ("PATCH", record_path + "/protection", {"is_protected": True}),
            ("DELETE", record_path, None),
            ("POST", self.zone_path + "/tags", {"key": "unauthorized"}),
            ("PATCH", tag_path, {"value": "unauthorized"}),
            ("DELETE", tag_path, None),
            ("GET", self.zone_path + "/changes", None),
        ):
            with self.subTest(method=method, path=path):
                response = self.client.request(method, path, **({"json": body} if body else {}))
                self.assertEqual(response.status_code, 404, response.text)
        self.assertEqual(self.counts(), before)
        with self.sessions() as db:
            self.assertEqual(db.get(DNSRecord, record["id"]).ttl, 300)
            self.assertFalse(db.get(DNSRecord, record["id"]).is_protected)

    def test_record_id_cannot_be_used_under_another_owned_zone(self):
        record = self.create_record()
        other = self.client.post("/api/zones", json={"domain_name": "other.example"})
        self.assertEqual(other.status_code, 201, other.text)
        path = "/api/zones/" + other.json()["id"] + "/records/" + record["id"]
        self.assertEqual(self.client.get(path).status_code, 404)
        self.assertEqual(self.client.patch(path, json={"ttl": 600}).status_code, 404)
        self.assertEqual(self.client.delete(path).status_code, 404)
        self.assertEqual(self.client.patch(path + "/protection", json={"is_protected": True}).status_code, 404)

    def test_history_tracks_advanced_mutations_and_skips_standard(self):
        standard = self.create_record("standard")
        standard_path = self.records_path + "/" + standard["id"]
        self.assertEqual(self.client.patch(standard_path, json={"ttl": 600}).status_code, 200)
        for enabled in (True, False):
            response = self.client.patch(standard_path + "/protection", json={
                "is_protected": enabled,
            })
            self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.client.delete(standard_path).status_code, 204)
        self.assertEqual(self.counts()[1], 0)
        self.assertEqual(self.client.get(self.zone_path + "/changes").status_code, 403)
        self.upgrade()
        record = self.create_record("advanced")
        path = self.records_path + "/" + record["id"]
        self.assertEqual(self.client.patch(path, json={"ttl": 600}).status_code, 200)
        for enabled in (True, False):
            response = self.client.patch(path + "/protection", json={
                "is_protected": enabled, "protection_comment": "Keep" if enabled else None,
            })
            self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.client.delete(path).status_code, 204)
        changes = [item for item in reversed(self.history()) if item["resource_id"] == record["id"]]
        self.assertEqual([item["action"] for item in changes], [
            "CREATE", "UPDATE", "ENABLE_PROTECTION", "DISABLE_PROTECTION", "DELETE",
        ])
        self.assertIsNone(changes[0]["previous_state"])
        self.assertEqual(changes[1]["previous_state"]["ttl"], 300)
        self.assertEqual(changes[1]["new_state"]["ttl"], 600)
        self.assertIsNone(changes[3]["new_state"]["protection_comment"])
        self.assertEqual(changes[4]["previous_state"]["record_name"], "advanced.example.com")
        self.assertIsNone(changes[4]["new_state"])
        retained = {item["id"] for item in self.history()}
        self.assertEqual(self.client.patch(self.zone_path, json={"tier": "standard"}).status_code, 200)
        self.create_record("after-downgrade")
        self.assertEqual(self.counts()[1], len(retained))
        self.upgrade()
        self.assertTrue(retained.issubset({item["id"] for item in self.history()}))


if __name__ == "__main__":
    unittest.main()
