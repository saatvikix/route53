
import re
from datetime import datetime

from pydantic import Field, field_validator

from app.core.schemas import ORMResponse, RequestSchema


class LoginRequest(RequestSchema):

    email: str = Field(
        min_length=3,
        max_length=254,
    )

    password: str = Field(
        min_length=1,
        max_length=128,
    )

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:

        value = value.strip().lower()

        if not re.fullmatch(
            r"[^@\s]+@[^@\s]+\.[^@\s]+",
            value,
        ):
            raise ValueError(
                "Enter a valid email address"
            )

        return value


class SignupRequest(LoginRequest):

    account_name: str = Field(
        min_length=1,
        max_length=100,
    )

    password: str = Field(
        min_length=8,
        max_length=128,
    )

    @field_validator("account_name")
    @classmethod
    def validate_account_name(cls, value: str) -> str:

        value = value.strip()

        if not value:
            raise ValueError(
                "Account name cannot be empty"
            )

        return value


class UserResponse(ORMResponse):

    id: str

    account_id: str

    account_name: str

    email: str

    account_color: str | None

    credits_remaining: float

    trial_expires_at: datetime | None

    days_remaining: int | None = None

    created_at: datetime


class LoginResponse(ORMResponse):

    message: str

    user: UserResponse
