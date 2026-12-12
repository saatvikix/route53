from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.modules.auth.models import User


DEMO_ACCOUNT_ID = "123456789012"


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


def get_current_user(db: Session = Depends(get_db)) -> User:
    user = db.scalar(
        select(User).where(
            User.account_id == DEMO_ACCOUNT_ID
        )
    )

    if user is None:
        raise HTTPException(
            status_code=500,
            detail="Demo account is not initialized"
        )

    return user