"""Shared SQLite configuration and model registration."""
import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from sqlalchemy import Enum as SAEnum, create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Base(DeclarativeBase):
    pass


def enum_column(enum_class, name):
    return SAEnum(enum_class, values_callable=lambda cls: [item.value for item in cls],
                  native_enum=False, create_constraint=True, name=name)


def new_id():
    return uuid4().hex


def new_zone_id():
    return "Z" + uuid4().hex[:20].upper()


def utcnow():
    # SQLite stores naive datetimes; these values always represent UTC.
    return datetime.now(timezone.utc).replace(tzinfo=None)


def make_engine(database_url):
    url = make_url(database_url)

    if url.get_backend_name() != "sqlite":
        raise ValueError("Only SQLite databases are supported")
    
    if url.database and url.database != ":memory:":
        Path(url.database).expanduser().resolve().parent.mkdir(parents=True, exist_ok=True)
        
    engine = create_engine(url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


_default_path = Path(__file__).resolve().parents[2] / "data" / "route53.db"
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///" + str(_default_path.as_posix()))
engine = make_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def init_db(target_engine=None):
    # Import here to avoid models importing a partially initialized database module.
    from app.modules.auth import models as auth_models
    from app.modules.hosted_zones import models as zone_models
    from app.modules.dns_records import models as record_models
    from app.modules.tags import models as tag_models
    from app.modules.change_history import models as history_models

    Base.metadata.create_all(target_engine or engine)
