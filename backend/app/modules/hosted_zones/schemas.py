
import re
from datetime import datetime

from pydantic import Field, field_validator, model_validator

from app.core.enums import ZoneTier, ZoneType
from app.core.schemas import (
    ORMResponse,
    RequestSchema,
    PaginatedResponse,
)
from app.modules.tags.schemas import TagCreate, TagResponse


class HostedZoneCreate(RequestSchema):
    domain_name: str = Field(min_length=1, max_length=253)
    tier: ZoneTier = ZoneTier.STANDARD
    zone_type: ZoneType = ZoneType.PUBLIC

    description: str | None = Field(
        default=None,
        max_length=256,
    )

    tags: list[TagCreate] = Field(default_factory=list)

    @field_validator("domain_name")
    @classmethod
    def validate_domain_name(cls, value: str) -> str:
        value = value.strip().lower().rstrip(".")

        if not value or len(value) > 253:
            raise ValueError("Invalid domain name")

        labels = value.split(".")

        for label in labels:
            if not re.fullmatch(
                r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?",
                label,
            ):
                raise ValueError("Invalid domain name")

        return value

    @field_validator("tags")
    @classmethod
    def validate_tags(cls, tags: list[TagCreate]):
        keys = [tag.key for tag in tags]

        if len(keys) != len(set(keys)):
            raise ValueError("Duplicate tag keys are not allowed")

        return tags


class HostedZoneUpdate(RequestSchema):
    description: str | None = Field(
        default=None,
        max_length=256,
    )

    tier: ZoneTier | None = None

    @model_validator(mode="after")
    def validate_update(self):
        if "tier" in self.model_fields_set and self.tier is None:
            raise ValueError("Tier cannot be null")

        return self


class HostedZoneResponse(ORMResponse):
    id: str
    domain_name: str
    tier: ZoneTier
    zone_type: ZoneType
    description: str | None
    created_by: str
    record_count: int
    created_at: datetime
    updated_at: datetime


class HostedZoneDetailResponse(HostedZoneResponse):
    query_log_enabled: bool
    query_log_destination: str | None
    change_history_enabled: bool

    name_servers: list[str] = Field(default_factory=list)
    tags: list[TagResponse] = Field(default_factory=list)


HostedZoneListResponse = PaginatedResponse[HostedZoneResponse]
