
from datetime import datetime
from ipaddress import IPv4Address, IPv6Address

from pydantic import Field, field_validator, model_validator

from app.core.enums import RecordType, RoutingPolicy
from app.core.schemas import (
    ORMResponse,
    RequestSchema,
    PaginatedResponse,
)


class RecordCreate(RequestSchema):
    record_name: str = Field(default="", max_length=253)
    record_type: RecordType

    routing_policy: RoutingPolicy = RoutingPolicy.SIMPLE
    differentiator: str | None = None
    routing_config: dict | None = None

    is_alias: bool = False

    values: list[str] | None = None
    ttl: int | None = Field(default=None, ge=0)

    alias_endpoint_type: str | None = None
    alias_region: str | None = None
    alias_target: str | None = None

    health_check_id: str | None = None
    evaluate_target_health: bool | None = None

    is_protected: bool = False

    protection_comment: str | None = Field(
        default=None,
        max_length=256,
    )

    @field_validator("record_name")
    @classmethod
    def normalize_record_name(cls, value: str) -> str:
        return value.strip().lower().rstrip(".")

    @field_validator("values")
    @classmethod
    def validate_values(cls, values: list[str] | None):
        if values is None:
            return None

        values = [value.strip() for value in values]

        if not values or any(not value for value in values):
            raise ValueError("Record values cannot be empty")

        return values

    @model_validator(mode="after")
    def validate_record(self):

        # Alias validation
        if self.is_alias:
            if self.record_type not in {
                RecordType.A,
                RecordType.AAAA,
                RecordType.CNAME,
            }:
                raise ValueError(
                    "Alias is not supported for this record type"
                )

            if not self.alias_target or not self.alias_target.strip():
                raise ValueError("Alias target is required")

            if self.values is not None or self.ttl is not None:
                raise ValueError(
                    "Alias records cannot contain values or TTL"
                )

        else:
            if not self.values:
                raise ValueError("Record values are required")

            if self.ttl is None:
                self.ttl = 300

            if any(
                value is not None
                for value in (
                    self.alias_endpoint_type,
                    self.alias_region,
                    self.alias_target,
                    self.evaluate_target_health,
                )
            ):
                raise ValueError(
                    "Non-alias records cannot contain alias configuration"
                )

            # Basic record-type validation
            if self.record_type == RecordType.A:
                for value in self.values:
                    try:
                        IPv4Address(value)
                    except ValueError:
                        raise ValueError(
                            f"Invalid IPv4 address: {value}"
                        )

            elif self.record_type == RecordType.AAAA:
                for value in self.values:
                    try:
                        IPv6Address(value)
                    except ValueError:
                        raise ValueError(
                            f"Invalid IPv6 address: {value}"
                        )

            elif self.record_type == RecordType.CNAME:
                if len(self.values) != 1:
                    raise ValueError(
                        "CNAME records require exactly one value"
                    )

        # Routing policy validation
        if self.routing_policy == RoutingPolicy.SIMPLE:
            if self.differentiator or self.routing_config:
                raise ValueError(
                    "Simple routing does not require routing configuration"
                )

        else:
            if not self.differentiator or not self.differentiator.strip():
                raise ValueError(
                    "A differentiator is required for non-simple routing"
                )

        if self.routing_policy == RoutingPolicy.WEIGHTED:
            config = self.routing_config or {}
            weight = config.get("weight")

            if type(weight) is not int or not 0 <= weight <= 255:
                raise ValueError(
                    "Weight must be an integer between 0 and 255"
                )

        if self.routing_policy == RoutingPolicy.FAILOVER:
            config = self.routing_config or {}

            if config.get("role") not in {"PRIMARY", "SECONDARY"}:
                raise ValueError(
                    "Failover role must be PRIMARY or SECONDARY"
                )

        # Record protection validation
        if not self.is_protected and self.protection_comment:
            raise ValueError(
                "Protection comment requires record protection"
            )

        return self


class RecordUpdate(RequestSchema):
    record_name: str | None = Field(
        default=None,
        max_length=253,
    )

    record_type: RecordType | None = None

    routing_policy: RoutingPolicy | None = None
    differentiator: str | None = None
    routing_config: dict | None = None

    is_alias: bool | None = None

    values: list[str] | None = None
    ttl: int | None = Field(default=None, ge=0)

    alias_endpoint_type: str | None = None
    alias_region: str | None = None
    alias_target: str | None = None

    health_check_id: str | None = None
    evaluate_target_health: bool | None = None

    @model_validator(mode="after")
    def validate_update(self):
        non_nullable_fields = {
            "record_name",
            "record_type",
            "routing_policy",
            "is_alias",
        }

        for field in non_nullable_fields:
            if (
                field in self.model_fields_set
                and getattr(self, field) is None
            ):
                raise ValueError(f"{field} cannot be null")

        return self


class RecordResponse(ORMResponse):
    id: str
    hosted_zone_id: str

    record_name: str
    record_type: RecordType

    routing_policy: RoutingPolicy
    differentiator: str | None
    routing_config: dict | None

    is_alias: bool

    values: list[str] | None
    ttl: int | None

    alias_endpoint_type: str | None
    alias_region: str | None
    alias_target: str | None

    health_check_id: str | None
    evaluate_target_health: bool | None

    is_protected: bool
    protection_comment: str | None

    created_at: datetime
    updated_at: datetime


class RecordBatchCreate(RequestSchema):
    records: list[RecordCreate] = Field(
        min_length=1,
        max_length=100,
    )


class RecordProtectionUpdate(RequestSchema):
    is_protected: bool

    protection_comment: str | None = Field(
        default=None,
        max_length=256,
    )

    @model_validator(mode="after")
    def validate_protection(self):
        if not self.is_protected:
            self.protection_comment = None

        return self


RecordListResponse = PaginatedResponse[RecordResponse]
