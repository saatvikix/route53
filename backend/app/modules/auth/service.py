
import secrets
from datetime import timedelta

from fastapi import HTTPException

from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import utcnow

from app.core.security import (
    hash_password,
    verify_password,
)

from app.modules.auth.models import User

from app.modules.auth.schemas import (
    SignupRequest,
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


def find_user_by_email(
    db: Session,
    email: str,
):

    return db.scalar(
        select(User).where(
            func.lower(User.email)
            == email.strip().lower()
        )
    )


def generate_account_id(db: Session):

    while True:

        account_id = (
            f"{secrets.randbelow(10**12):012d}"
        )

        existing = db.scalar(
            select(User).where(
                User.account_id == account_id
            )
        )

        if existing is None:
            return account_id


def signup(
    db: Session,
    data: SignupRequest,
):

    existing = find_user_by_email(
        db,
        data.email,
    )

    if existing is not None:

        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists",
        )

    user = User(
        account_id=generate_account_id(db),
        account_name=data.account_name,
        email=data.email,
        password_hash=hash_password(
            data.password
        ),
        account_color=None,
        credits_remaining=100,
        trial_expires_at=(
            utcnow() + timedelta(days=180)
        ),
    )

    try:

        db.add(user)
        db.commit()
        db.refresh(user)

    except IntegrityError as error:

        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Account already exists or account ID conflict. Please retry.",
        ) from error

    except Exception:

        db.rollback()
        raise

    return user


def login(
    db: Session,
    data: LoginRequest,
):

    user = find_user_by_email(
        db,
        data.email,
    )

    if user is None:

        raise HTTPException(
            status_code=401,
            detail="Invalid email address or password",
        )

    if not verify_password(
        data.password,
        user.password_hash,
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid email address or password",
        )

    return user
