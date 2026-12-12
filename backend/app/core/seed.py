from datetime import timedelta

from sqlalchemy import select

from app.core.database import SessionLocal, utcnow
from app.core.dependencies import DEMO_ACCOUNT_ID
from app.modules.auth.models import User


def seed_database():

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
            account_name="Demo Account",
            account_color=None,
            credits_remaining=100,
            trial_expires_at=utcnow() + timedelta(days=180),
        )

        db.add(user)
        db.commit()