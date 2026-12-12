import tempfile
import os
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import sessionmaker

from app.core.database import init_db, make_engine
from app.core.dependencies import DEMO_ACCOUNT_ID
from app.core.seed import seed_database
from app.main import app
from app.modules.auth.models import User
from app.modules.dns_records.models import DNSRecord
from app.modules.hosted_zones.models import HostedZone
from app.modules.tags.models import HostedZoneTag


class HostedZoneAPITests(unittest.TestCase):
    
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

        # Configure the seed account for testing only.
        env_patch = patch.dict(
            os.environ,
            {
                "SEED_ACCOUNT_EMAIL": "test@example.com",
                "SEED_ACCOUNT_PASSWORD": "TestPassword123!",
            },
        )

        env_patch.start()
        self.addCleanup(env_patch.stop)

        # Redirect application database connections
        # to the temporary test database.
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

        # Authenticate with the seeded test account.
        response = self.client.post(
            "/api/auth/login",
            json={
                "email": "test@example.com",
                "password": "TestPassword123!",
            },
        )

        self.assertEqual(
            response.status_code,
            200,
            response.text,
        )

    def create(self, domain='example.com', **fields):
        response = self.client.post('/api/zones', json={'domain_name': domain, **fields})
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def test_advanced_zone_automatically_records_history(self):
        zone = self.create(tier="advanced")
        self.assertTrue(zone["change_history_enabled"])
        path = "/api/zones/" + zone["id"]
        manual = self.client.patch(path, json={"change_history_enabled": False})
        self.assertEqual(manual.status_code, 422, manual.text)
        history = self.client.get(path + "/changes")
        self.assertEqual(history.status_code, 200, history.text)
        self.assertEqual(history.json()["items"][0]["action"], "CREATE")
        self.assertEqual(history.json()["items"][0]["new_state"]["tier"], "advanced")

    def test_tier_transitions_restrict_and_preserve_history(self):
        path = "/api/zones/" + self.create()["id"]
        self.assertEqual(self.client.get(path + "/changes").status_code, 403)
        self.assertEqual(self.client.patch(path, json={"change_history_enabled": True}).status_code, 422)

        upgrade = self.client.patch(path, json={"tier": "advanced"})
        self.assertEqual(upgrade.status_code, 200, upgrade.text)
        self.assertTrue(upgrade.json()["change_history_enabled"])
        tag = self.client.post(path + "/tags", json={"key": "first", "value": "recorded"})
        self.assertEqual(tag.status_code, 201, tag.text)
        before = self.client.get(path + "/changes").json()["items"]
        self.assertIn(tag.json()["id"], [item["resource_id"] for item in before])

        downgrade = self.client.patch(path, json={"tier": "standard"})
        self.assertEqual(downgrade.status_code, 200, downgrade.text)
        self.assertFalse(downgrade.json()["change_history_enabled"])
        self.assertEqual(self.client.get(path + "/changes").status_code, 403)
        skipped = self.client.post(path + "/tags", json={"key": "second", "value": "not recorded"})
        self.assertEqual(skipped.status_code, 201, skipped.text)

        self.assertEqual(self.client.patch(path, json={"tier": "advanced"}).status_code, 200)
        after = self.client.get(path + "/changes").json()["items"]
        self.assertTrue({item["id"] for item in before}.issubset({item["id"] for item in after}))
        self.assertNotIn(skipped.json()["id"], [item["resource_id"] for item in after])
        self.assertEqual(len(after), len(before) + 1)

    def test_existing_zones_use_tier_even_if_stored_history_flag_differs(self):
        standard = self.create()["id"]
        advanced = self.create("advanced.example", tier="advanced")["id"]
        with self.sessions() as db:
            db.get(HostedZone, standard).change_history_enabled = True
            db.get(HostedZone, advanced).change_history_enabled = False
            db.commit()

        for id, enabled in ((standard, False), (advanced, True)):
            path = "/api/zones/" + id
            self.assertEqual(self.client.get(path).json()["change_history_enabled"], enabled)
            history = self.client.get(path + "/changes")
            self.assertEqual(history.status_code, 200 if enabled else 403, history.text)
            tag = self.client.post(path + "/tags", json={"key": "legacy"})
            self.assertEqual(tag.status_code, 201, tag.text)
            if enabled:
                self.assertIn(tag.json()["id"], [
                    change["resource_id"] for change in self.client.get(path + "/changes").json()["items"]
                ])

    def insert_record(self, zone_id):
        with self.sessions() as db:
            db.add(DNSRecord(hosted_zone_id=zone_id, record_name='www.example.com',
                             record_type='A', values=['192.0.2.1']))
            db.commit()

    
    def other_zone(self):

        with self.sessions() as db:

            other_user = User(
                account_id='999999999999',
                account_name='Other',
                email='other@example.com',
                password_hash='test-hash',
            )

            zone = HostedZone(
                user=other_user,
                domain_name='other.example',
                zone_type='private',
            )

            db.add(zone)
            db.commit()

            return zone.id

    def test_create_persists_fields_defaults_and_tags(self):
        data = self.create(' EXAMPLE.COM. ', zone_type='private', tier='advanced',
                           description='Example', tags=[{'key': 'env', 'value': 'test'}])
        self.assertRegex(data['id'], r'^Z[0-9A-F]{20}$')
        self.assertEqual((data['domain_name'], data['zone_type'], data['tier'], data['description']),
                         ('example.com', 'private', 'advanced', 'Example'))
        self.assertEqual(data['record_count'], 2)
        self.assertEqual(len(data['name_servers']), 4)
        self.assertEqual([(t['key'], t['value']) for t in data['tags']], [('env', 'test')])
        with self.sessions() as db:
            zone = db.get(HostedZone, data['id'])
            self.assertEqual((zone.domain_name, zone.zone_type.value, zone.tier.value, zone.description),
                             ('example.com', 'private', 'advanced', 'Example'))
            records = {r.record_type.value: r for r in zone.records}
            self.assertEqual(set(records), {'NS', 'SOA'})
            self.assertEqual(records['NS'].values, data['name_servers'])
            self.assertEqual([(t.key, t.value) for t in zone.tags], [('env', 'test')])

    def test_create_validation_and_no_partial_data(self):
        for payload in (
            {'domain_name': 'bad..example'}, {'domain_name': '-bad.example'},
            {'domain_name': 'example.com', 'zone_type': 'invalid'},
            {'domain_name': 'example.com', 'tier': 'invalid'},
            {'domain_name': 'example.com', 'tags': [{'key': 'x'}, {'key': ' x '}]},
        ):
            with self.subTest(payload=payload):
                self.assertEqual(self.client.post('/api/zones', json=payload).status_code, 422)
        with self.sessions() as db:
            for model in (HostedZone, DNSRecord, HostedZoneTag):
                self.assertEqual(db.scalar(select(func.count()).select_from(model)), 0)

    def test_create_transaction_rolls_back_on_failure(self):
        with patch('app.modules.hosted_zones.service.create_default_records', side_effect=RuntimeError('failure')):
            with self.assertRaises(RuntimeError):
                self.client.post('/api/zones', json={'domain_name': 'example.com'})
        with self.sessions() as db:
            for model in (HostedZone, DNSRecord, HostedZoneTag):
                self.assertEqual(db.scalar(select(func.count()).select_from(model)), 0)

    def test_list_search_filter_pagination_order_and_ownership(self):
        a = self.create('alpha.example', zone_type='private')
        self.create('beta.example')
        self.create('gamma.example', zone_type='private')
        self.insert_record(a['id'])
        self.other_zone()
        first = self.client.get('/api/zones', params={'page': 1, 'page_size': 2}).json()
        second = self.client.get('/api/zones', params={'page': 2, 'page_size': 2}).json()
        self.assertEqual((first['total'], first['total_pages'], second['total'], second['total_pages']), (3, 2, 3, 2))
        self.assertEqual([z['domain_name'] for z in first['items'] + second['items']],
                         ['alpha.example', 'beta.example', 'gamma.example'])
        self.assertEqual(first['items'][0]['record_count'], 3)
        search = self.client.get('/api/zones', params={'search': 'ALPHA'}).json()
        self.assertEqual([z['id'] for z in search['items']], [a['id']])
        self.assertEqual(self.client.get('/api/zones', params={'search': 'nonexistent'}).json()['items'], [])
        private = self.client.get('/api/zones', params={'zone_type': 'private'}).json()
        self.assertEqual([z['domain_name'] for z in private['items']], ['alpha.example', 'gamma.example'])
        for params in ({'page': 0}, {'page_size': 0}, {'page_size': 101}, {'page': 'bad'}):
            with self.subTest(params=params):
                self.assertEqual(self.client.get('/api/zones', params=params).status_code, 422)

    def test_get_details_and_ownership(self):
        created = self.create(tags=[{'key': 'team', 'value': 'dns'}])
        response = self.client.get('/api/zones/' + created['id'])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), created)
        self.assertFalse(response.json()['query_log_enabled'])
        self.assertIsNone(response.json()['query_log_destination'])
        self.assertFalse(response.json()['change_history_enabled'])
        for zone_id in ('missing', self.other_zone()):
            self.assertEqual(self.client.get('/api/zones/' + zone_id).status_code, 404)

    def test_patch_validation_partial_updates_and_persistence(self):
        zone = self.create(description='before', tags=[{'key': 'env', 'value': 'test'}])
        path = '/api/zones/' + zone['id']
        response = self.client.patch(path, json={'description': 'after'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['tier'], 'standard')
        response = self.client.patch(path, json={'tier': 'advanced'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['description'], 'after')
        self.assertEqual(response.json()['tags'], zone['tags'])
        for payload in ({'tier': 'invalid'}, {'tier': None}, {'domain_name': 'changed.example'}):
            self.assertEqual(self.client.patch(path, json=payload).status_code, 422)
        self.assertEqual(self.client.patch('/api/zones/missing', json={'tier': 'advanced'}).status_code, 404)
        self.assertEqual(self.client.patch('/api/zones/' + self.other_zone(), json={'tier': 'advanced'}).status_code, 404)
        with self.sessions() as db:
            saved = db.get(HostedZone, zone['id'])
            self.assertEqual((saved.description, saved.tier.value, saved.domain_name), ('after', 'advanced', 'example.com'))

    def test_delete_cascades_and_returns_empty_body(self):
        zone = self.create(tags=[{'key': 'env', 'value': 'test'}])
        path = '/api/zones/' + zone['id']
        response = self.client.delete(path)
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response.content, b'')
        self.assertEqual(self.client.get(path).status_code, 404)
        with self.sessions() as db:
            self.assertIsNone(db.get(HostedZone, zone['id']))
            for model in (DNSRecord, HostedZoneTag):
                self.assertEqual(db.scalars(select(model).where(model.hosted_zone_id == zone['id'])).all(), [])
        self.assertEqual(self.client.delete('/api/zones/missing').status_code, 404)
        self.assertEqual(self.client.delete('/api/zones/' + self.other_zone()).status_code, 404)

    def test_delete_rejects_nondefault_and_protected_records(self):
        for protected in (False, True):
            with self.subTest(protected=protected):
                zone = self.create(f'{protected}.example', tags=[{'key': 'env', 'value': 'test'}])
                if protected:
                    with self.sessions() as db:
                        record = db.scalar(select(DNSRecord).where(DNSRecord.hosted_zone_id == zone['id']))
                        record.is_protected = True
                        db.commit()
                else:
                    self.insert_record(zone['id'])
                self.assertEqual(self.client.delete('/api/zones/' + zone['id']).status_code, 409)
                with self.sessions() as db:
                    saved = db.get(HostedZone, zone['id'])
                    self.assertIsNotNone(saved)
                    self.assertEqual(len(saved.records), 2 if protected else 3)
                    self.assertEqual(len(saved.tags), 1)

    def test_reconnect_and_repeated_seed(self):
        zone = self.create(tags=[{'key': 'env', 'value': 'test'}])
        self.assertEqual(self.client.patch('/api/zones/' + zone['id'], json={'description': 'persisted', 'tier': 'advanced'}).status_code, 200)
        seed_database()
        seed_database()
        self.engine.dispose()
        engine = make_engine(self.url)
        try:
            with sessionmaker(bind=engine)() as db:
                self.assertEqual(db.scalar(select(func.count()).select_from(User).where(User.account_id == DEMO_ACCOUNT_ID)), 1)
                saved = db.get(HostedZone, zone['id'])
                self.assertEqual((saved.description, saved.tier.value), ('persisted', 'advanced'))
                self.assertEqual(len(saved.records), 2)
                self.assertEqual([(tag.key, tag.value) for tag in saved.tags], [('env', 'test')])
        finally:
            engine.dispose()


if __name__ == '__main__':
    unittest.main()
