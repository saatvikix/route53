
from datetime import datetime

from pydantic import Field, field_validator

from app.core.schemas import ORMResponse, RequestSchema


class LoginRequest(RequestSchema):
    account_name: str = Field(min_length=1, max_length=100)

    @field_validator("account_name")
    @classmethod
    def validate_account_name(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Account name cannot be empty")

        return value


class UserResponse(ORMResponse):
    id: str
    account_id: str
    account_name: str
    account_color: str | None

    credits_remaining: float
    trial_expires_at: datetime | None

    days_remaining: int | None = None

    created_at: datetime


class LoginResponse(ORMResponse):
    message: str
    user: UserResponse
