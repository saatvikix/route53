import tempfile
import unittest
from pathlib import Path

from sqlalchemy import delete, inspect, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, configure_mappers

from app.core.database import Base, init_db, make_engine
from app.modules.auth.models import User
from app.modules.hosted_zones.models import HostedZone
from app.modules.dns_records.models import DNSRecord
from app.modules.tags.models import HostedZoneTag
from app.modules.change_history.models import ChangeHistory


class DatabaseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.url = 'sqlite:///' + (Path(self.tmp.name) / 'nested' / 'test.db').as_posix()
        self.engine = make_engine(self.url)
        init_db(self.engine)
        self.session = Session(self.engine, expire_on_commit=False)
        self.user = User(account_id='123456789012', account_name='Example')
        self.zone = HostedZone(user=self.user, domain_name='example.com', zone_type='public')
        self.session.add(self.zone)
        self.session.commit()

    def tearDown(self):
        self.session.close()
        self.engine.dispose()
        self.tmp.cleanup()

    def test_registration_and_tables(self):
        configure_mappers()
        self.assertEqual(set(inspect(self.engine).get_table_names()),
                         {'users', 'hosted_zones', 'dns_records', 'hosted_zone_tags', 'change_history'})
        self.assertEqual(len(Base.registry.mappers), 5)
        self.assertTrue(self.user.id)
        self.assertRegex(self.zone.id, r'^Z[0-9A-F]{20}$')
        self.assertIsNotNone(self.user.created_at)
        self.assertIsNotNone(self.zone.created_at)
        self.assertIsNotNone(self.zone.updated_at)

    def test_persistence_relationships_defaults_and_updates(self):
        record = DNSRecord(hosted_zone=self.zone, record_name='example.com', record_type='A',
                           values=['192.0.2.1'], routing_config={'weight': 10})
        alias = DNSRecord(hosted_zone=self.zone, record_name='alias.example.com', record_type='A',
                          is_alias=True, alias_target='target')
        tag = HostedZoneTag(hosted_zone=self.zone, key='environment', value='test')
        change = ChangeHistory(hosted_zone=self.zone, user=self.user, action='CREATE',
                               new_state={'values': ['192.0.2.1']}, resource_type="DNS_RECORD", resource_id="test-recprd-001")
        self.session.add_all([record, alias, tag, change])
        self.session.commit()
        self.assertTrue(all(x.id for x in (record, alias, tag, change)))
        self.assertEqual(record.ttl, 300)
        self.assertIsNone(alias.ttl)
        self.assertIsNone(alias.values)
        self.assertFalse(record.is_protected)
        self.assertIsNotNone(change.created_at)
        old_zone, old_record = self.zone.updated_at, record.updated_at
        self.zone.description = 'updated'
        record.record_name = 'www.example.com'
        self.session.commit()
        self.assertGreater(self.zone.updated_at, old_zone)
        self.assertGreater(record.updated_at, old_record)
        zone_id, user_id = self.zone.id, self.user.id
        self.session.close()
        self.engine.dispose()
        self.engine = make_engine(self.url)
        self.session = Session(self.engine)
        zone = self.session.get(HostedZone, zone_id)
        self.assertEqual(zone.user.id, user_id)
        self.assertEqual(zone.user.hosted_zones[0].id, zone_id)
        self.assertEqual(len(zone.records), 2)
        saved = next(r for r in zone.records if not r.is_alias)
        self.assertEqual(saved.values, ['192.0.2.1'])
        self.assertEqual(saved.routing_config, {'weight': 10})
        self.assertEqual(zone.tags[0].key, 'environment')
        self.assertEqual(zone.changes[0].new_state, {'values': ['192.0.2.1']})
        self.assertEqual(zone.changes[0].user.id, user_id)
        self.assertEqual(zone.user.changes[0].id, zone.changes[0].id)

    def assert_rejected(self, obj):
        self.session.add(obj)
        with self.assertRaises(IntegrityError):
            self.session.commit()
        self.session.rollback()

    def test_constraints(self):
        self.assert_rejected(User(account_id='123456789012', account_name='duplicate'))
        self.assert_rejected(HostedZone(user_id='missing', domain_name='bad', zone_type='public'))
        self.session.add(HostedZoneTag(hosted_zone_id=self.zone.id, key='x'))
        self.session.commit()
        self.assert_rejected(HostedZoneTag(hosted_zone_id=self.zone.id, key='x'))
        self.assert_rejected(DNSRecord(hosted_zone_id=self.zone.id, record_name='x', record_type='A', ttl=-1))
        self.assert_rejected(HostedZone(user_id=self.user.id, domain_name='x', zone_type='invalid'))
        self.assert_rejected(HostedZone(user_id=self.user.id, domain_name='x', zone_type='public', tier='invalid'))
        self.assert_rejected(DNSRecord(hosted_zone_id=self.zone.id, record_name='x', record_type='invalid'))
        self.assert_rejected(DNSRecord(hosted_zone_id=self.zone.id, record_name='x', record_type='A', routing_policy='invalid'))
        self.assertEqual(self.session.execute(text('PRAGMA foreign_keys')).scalar_one(), 1)

    def test_cascade_database_and_orm(self):
        for use_bulk in (True, False):
            zone = HostedZone(user=self.user, domain_name='cascade.example', zone_type='public')
            zone.records.append(DNSRecord(record_name='x', record_type='A'))
            zone.tags.append(HostedZoneTag(key='x'))
            zone.changes.append(ChangeHistory(user=self.user, resource_type="DNS_RECORD",resource_id="test-record-001", action="CREATE",))
            self.session.add(zone)
            self.session.commit()
            zone_id = zone.id
            if use_bulk:
                self.session.execute(delete(HostedZone).where(HostedZone.id == zone_id))
            else:
                # Exercise ORM cascade with loaded children as well.
                self.assertEqual(len(zone.records), 1)
                self.session.delete(zone)
            self.session.commit()
            for cls in (DNSRecord, HostedZoneTag, ChangeHistory):
                self.assertEqual(self.session.scalars(select(cls).where(cls.hosted_zone_id == zone_id)).all(), [])

    def test_explicit_null_ttl(self):
        record = DNSRecord(hosted_zone_id=self.zone.id, record_name='x', record_type='A', ttl=None)
        self.session.add(record)
        self.session.commit()
        self.session.expire(record)
        self.assertIsNone(record.ttl)


if __name__ == '__main__':
    unittest.main()
