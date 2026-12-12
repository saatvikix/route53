from fastapi import Depends, HTTPException, Request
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


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:

    user_id = request.session.get("user_id")

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Not authenticated",
        )

    user = db.scalar(
        select(User).where(
            User.id == user_id,
            User.account_id == DEMO_ACCOUNT_ID,
        )
    )

    if user is None:
        request.session.clear()

        raise HTTPException(
            status_code=401,
            detail="Invalid session",
        )

    return user
