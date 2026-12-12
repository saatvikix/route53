
from sqlalchemy import DateTime, Numeric, String, Index, func
from sqlalchemy.orm import mapped_column, relationship

from app.core.database import Base, new_id, utcnow


class User(Base):

    __tablename__ = "users"

    id = mapped_column(
        String,
        primary_key=True,
        default=new_id,
    )

    account_id = mapped_column(
        String(12),
        unique=True,
        nullable=False,
    )

    account_name = mapped_column(
        String,
        nullable=False,
    )

    email = mapped_column(
        String(254),
        nullable=False,
    )

    password_hash = mapped_column(
        String,
        nullable=False,
    )

    account_color = mapped_column(
        String,
        nullable=True,
    )

    credits_remaining = mapped_column(
        Numeric(10, 2),
        default=100,
        nullable=False,
    )

    trial_expires_at = mapped_column(
        DateTime,
        nullable=True,
    )

    created_at = mapped_column(
        DateTime,
        default=utcnow,
        nullable=False,
    )

    hosted_zones = relationship(
        "HostedZone",
        back_populates="user",
    )

    changes = relationship(
        "ChangeHistory",
        back_populates="user",
    )

    __table_args__ = (
        Index(
            "uq_users_email_lower",
            func.lower(email),
            unique=True,
        ),
    )
