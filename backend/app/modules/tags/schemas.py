
from pydantic import Field, field_validator
from app.core.schemas import ORMResponse, RequestSchema


class TagCreate(RequestSchema):
    key: str = Field(min_length=1, max_length=128)
    value: str = Field(default="", max_length=256)

    @field_validator("key")
    @classmethod
    def validate_key(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Tag key cannot be empty")

        return value


class TagUpdate(RequestSchema):
    value: str = Field(max_length=256)


class TagResponse(ORMResponse):
    id: str
    hosted_zone_id: str
    key: str
    value: str
