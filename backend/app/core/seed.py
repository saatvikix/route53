
import os
from datetime import timedelta

from sqlalchemy import select

from app.core.database import SessionLocal, utcnow
from app.core.dependencies import DEMO_ACCOUNT_ID
from app.core.security import hash_password
from app.modules.auth.models import User


def seed_database():

    email = os.getenv("SEED_ACCOUNT_EMAIL")
    password = os.getenv("SEED_ACCOUNT_PASSWORD")

    # No shared account is created unless explicitly configured.
    if not email or not password:
        return

    if len(password) < 8:
        raise ValueError(
            "SEED_ACCOUNT_PASSWORD must contain at least 8 characters"
        )

    with SessionLocal() as db:

        existing_user = db.scalar(
            select(User).where(
                User.account_id == DEMO_ACCOUNT_ID
            )
        )

        if existing_user is not None:
            return

        user = User(
            account_id=DEMO_ACCOUNT_ID,
            account_name="Sample Account",
            email=email.strip().lower(),
            password_hash=hash_password(password),
            account_color=None,
            credits_remaining=100,
            trial_expires_at=(
                utcnow() + timedelta(days=180)
            ),
        )

        db.add(user)
        db.commit()
