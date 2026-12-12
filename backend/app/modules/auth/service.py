
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import utcnow
from app.core.dependencies import DEMO_ACCOUNT_ID

from app.modules.auth.models import User
from app.modules.auth.schemas import (
    LoginRequest,
    UserResponse,
)


def serialize_user(user: User):

    days_remaining = None

    if user.trial_expires_at is not None:
        remaining = user.trial_expires_at - utcnow()

        days_remaining = max(
            0,
            remaining.days,
        )

    response = UserResponse.model_validate(user)

    return response.model_copy(
        update={
            "days_remaining": days_remaining,
        }
    )


def login(
    db: Session,
    data: LoginRequest,
):

    user = db.scalar(
        select(User).where(
            User.account_id == DEMO_ACCOUNT_ID
        )
    )

    if user is None:
        raise HTTPException(
            status_code=500,
            detail="Demo account is not initialized",
        )

    if (
        user.account_name.strip().casefold()
        != data.account_name.strip().casefold()
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid demo account name",
        )

    return user
