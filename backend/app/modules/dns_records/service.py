
import re
from math import ceil

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import select, func, or_, cast, String
from sqlalchemy.orm import Session

from app.core.enums import RecordType, RoutingPolicy

from app.modules.dns_records.models import DNSRecord

from app.modules.hosted_zones.service import get_zone
from app.modules.change_history.service import add_change

def record_snapshot(record):
    return RecordResponse.model_validate(
        record
    ).model_dump(mode="json")

from app.modules.dns_records.schemas import (
    RecordCreate,
    RecordUpdate,
    RecordResponse,
    RecordListResponse,
    RecordBatchCreate,
    RecordProtectionUpdate,
)


# Convert relative record names into complete domain names
def normalize_record_name(name: str, domain: str):

    name = name.strip().lower()
    absolute = name.endswith(".")
    name = name.rstrip(".")

    domain = domain.lower().rstrip(".")

    if not name or name == "@":
        return domain

    if name == domain or name.endswith("." + domain):
        full_name = name

    elif absolute:
        raise HTTPException(
            status_code=422,
            detail="Record must belong to the hosted zone",
        )

    else:
        full_name = f"{name}.{domain}"

    if len(full_name) > 253:
        raise HTTPException(
            status_code=422,
            detail="Record name is too long",
        )

    for index, label in enumerate(full_name.split(".")):

        if label == "*" and index == 0:
            continue

        if not re.fullmatch(r"[a-z0-9_-]{1,63}", label):
            raise HTTPException(
                status_code=422,
                detail="Invalid record name",
            )

    return full_name


# Retrieve a record and verify hosted zone ownership
def get_record(
    db: Session,
    user_id: str,
    zone_id: str,
    record_id: str,
):

    get_zone(db, user_id, zone_id)

    record = db.scalar(
        select(DNSRecord).where(
            DNSRecord.id == record_id,
            DNSRecord.hosted_zone_id == zone_id,
        )
    )

    if record is None:
        raise HTTPException(
            status_code=404,
            detail="DNS record not found",
        )

    return record


# Identify default apex NS and SOA records
def is_default_record(record, zone):

    return (
        record.record_name == zone.domain_name
        and record.record_type in {
            RecordType.NS,
            RecordType.SOA,
        }
    )


# Check record-set conflicts
def check_record_conflict(
    db: Session,
    zone_id: str,
    name: str,
    record_type: RecordType,
    routing_policy: RoutingPolicy,
    differentiator: str | None,
    exclude_id: str | None = None,
):

    statement = select(DNSRecord).where(
        DNSRecord.hosted_zone_id == zone_id,
        DNSRecord.record_name == name,
    )

    if exclude_id is not None:
        statement = statement.where(
            DNSRecord.id != exclude_id
        )

    existing_records = db.scalars(statement).all()

    for existing in existing_records:

        # CNAME cannot coexist with other record types
        # at the same name.
        if (
            record_type == RecordType.CNAME
            or existing.record_type == RecordType.CNAME
        ):
            if existing.record_type != record_type:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        "CNAME cannot coexist with other "
                        "record types at the same name"
                    ),
                )

        if existing.record_type != record_type:
            continue

        # Do not mix routing policies for the same
        # record name and type.
        if existing.routing_policy != routing_policy:
            raise HTTPException(
                status_code=409,
                detail="Conflicting routing policy",
            )

        if routing_policy == RoutingPolicy.SIMPLE:
            raise HTTPException(
                status_code=409,
                detail="A record with this name and type already exists",
            )

        if existing.differentiator == differentiator:
            raise HTTPException(
                status_code=409,
                detail="Record differentiator already exists",
            )


# List and paginate records
def list_records(
    db: Session,
    user_id: str,
    zone_id: str,
    search: str = "",
    record_type: RecordType | None = None,
    routing_policy: RoutingPolicy | None = None,
    is_alias: bool | None = None,
    is_protected: bool | None = None,
    page: int = 1,
    page_size: int = 10,
):

    get_zone(db, user_id, zone_id)

    conditions = [
        DNSRecord.hosted_zone_id == zone_id
    ]

    if search.strip():
        term = f"%{search.strip()}%"

        conditions.append(
            or_(
                DNSRecord.record_name.ilike(term),
                DNSRecord.id.ilike(term),
                DNSRecord.alias_target.ilike(term),
                DNSRecord.differentiator.ilike(term),
                cast(DNSRecord.values, String).ilike(term),
            )
        )

    if record_type is not None:
        conditions.append(
            DNSRecord.record_type == record_type
        )

    if routing_policy is not None:
        conditions.append(
            DNSRecord.routing_policy == routing_policy
        )

    if is_alias is not None:
        conditions.append(
            DNSRecord.is_alias == is_alias
        )

    if is_protected is not None:
        conditions.append(
            DNSRecord.is_protected == is_protected
        )

    total = db.scalar(
        select(func.count())
        .select_from(DNSRecord)
        .where(*conditions)
    )

    statement = (
        select(DNSRecord)
        .where(*conditions)
        .order_by(
            DNSRecord.record_name,
            DNSRecord.record_type,
            DNSRecord.id,
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )

    records = db.scalars(statement).all()

    return RecordListResponse(
        items=[
            RecordResponse.model_validate(record)
            for record in records
        ],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=ceil(total / page_size),
    )


# Prepare validated record data for insertion/update
def prepare_record_data(
    db: Session,
    zone,
    data: RecordCreate,
    exclude_id: str | None = None,
):

    payload = data.model_dump()

    payload["record_name"] = normalize_record_name(
        data.record_name,
        zone.domain_name,
    )

    if payload["differentiator"] is not None:
        payload["differentiator"] = (
            payload["differentiator"].strip() or None
        )

    if (
        data.record_type == RecordType.CNAME
        and payload["record_name"] == zone.domain_name
    ):
        raise HTTPException(
            status_code=422,
            detail="CNAME cannot be created at the zone apex",
        )

    if (
        data.record_type == RecordType.SOA
        and payload["record_name"] != zone.domain_name
    ):
        raise HTTPException(
            status_code=422,
            detail="SOA records must belong to the zone apex",
        )

    if (
        payload["record_name"] == zone.domain_name
        and data.record_type in {RecordType.NS, RecordType.SOA}
        and data.routing_policy != RoutingPolicy.SIMPLE
    ):
        raise HTTPException(
            status_code=422,
            detail="Default records must use simple routing",
        )

    check_record_conflict(
        db=db,
        zone_id=zone.id,
        name=payload["record_name"],
        record_type=data.record_type,
        routing_policy=data.routing_policy,
        differentiator=payload["differentiator"],
        exclude_id=exclude_id,
    )

    return payload


# Insert a record without committing

def insert_record(
    db: Session,
    zone,
    data: RecordCreate,
):

    payload = prepare_record_data(
        db, zone, data
    )

    record = DNSRecord(
        hosted_zone_id=zone.id,
        **payload,
    )

    db.add(record)
    db.flush()

    add_change(
        db=db,
        zone_id=zone.id,
        user_id=zone.user_id,
        resource_type="DNS_RECORD",
        resource_id=record.id,
        action="CREATE",
        new_state=record_snapshot(record),
    )

    return record


# Create a single DNS record
def create_record(
    db: Session,
    user_id: str,
    zone_id: str,
    data: RecordCreate,
):

    zone = get_zone(db, user_id, zone_id)

    try:
        record = insert_record(db, zone, data)
        db.commit()

    except Exception:
        db.rollback()
        raise

    return record


# Create multiple records in one transaction
def create_records_batch(
    db: Session,
    user_id: str,
    zone_id: str,
    data: RecordBatchCreate,
):

    zone = get_zone(db, user_id, zone_id)

    try:
        records = []

        for record_data in data.records:
            record = insert_record(
                db,
                zone,
                record_data,
            )

            records.append(record)

        db.commit()

    except Exception:
        db.rollback()
        raise

    return records


# Update an existing record

def update_record(
    db: Session,
    user_id: str,
    zone_id: str,
    record_id: str,
    data: RecordUpdate,
):

    zone = get_zone(db, user_id, zone_id)

    record = get_record(
        db, user_id, zone_id, record_id
    )

    if record.is_protected:
        raise HTTPException(
            status_code=409,
            detail="Remove record protection before editing",
        )

    updates = data.model_dump(exclude_unset=True)

    # Obtain the existing record configuration.
    existing = RecordResponse.model_validate(
        record
    ).model_dump()

    # Keep only fields accepted by RecordCreate.
    payload = {
        field: existing[field]
        for field in RecordCreate.model_fields
        if field in existing
    }

    payload.update(updates)

    # Validate the complete merged configuration.
    try:
        validated = RecordCreate.model_validate(payload)

    except ValidationError as error:
        raise HTTPException(
            status_code=422,
            detail=error.errors(
                include_url=False,
                include_context=False,
            ),
        ) from error

    validated_payload = prepare_record_data(
        db,
        zone,
        validated,
        exclude_id=record.id,
    )

    # Preserve the identity of default NS/SOA records.
    if is_default_record(record, zone):
        if (
            validated_payload["record_name"] != record.record_name
            or validated_payload["record_type"] != record.record_type
        ):
            raise HTTPException(
                status_code=409,
                detail="Cannot rename or change the type of a default record",
            )

    # Capture the record before modification.
    previous_state = record_snapshot(record)

    try:
        for field, value in validated_payload.items():
            setattr(record, field, value)

        db.flush()

        # Record the modification in change history.
        add_change(
            db=db,
            zone_id=zone_id,
            user_id=user_id,
            resource_type="DNS_RECORD",
            resource_id=record.id,
            action="UPDATE",
            previous_state=previous_state,
            new_state=record_snapshot(record),
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return record


# Enable or disable record protection

def update_record_protection(
    db: Session,
    user_id: str,
    zone_id: str,
    record_id: str,
    data: RecordProtectionUpdate,
):

    record = get_record(
        db, user_id, zone_id, record_id
    )

    previous_state = record_snapshot(record)

    try:
        record.is_protected = data.is_protected
        record.protection_comment = data.protection_comment

        db.flush()

        add_change(
            db=db,
            zone_id=zone_id,
            user_id=user_id,
            resource_type="DNS_RECORD",
            resource_id=record.id,
            action=(
                "ENABLE_PROTECTION"
                if data.is_protected
                else "DISABLE_PROTECTION"
            ),
            previous_state=previous_state,
            new_state=record_snapshot(record),
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return record



# Delete a DNS record
def delete_record(
    db: Session,
    user_id: str,
    zone_id: str,
    record_id: str,
):

    zone = get_zone(db, user_id, zone_id)

    record = get_record(
        db, user_id, zone_id, record_id
    )

    if record.is_protected:
        raise HTTPException(
            status_code=409,
            detail="Remove record protection before deleting",
        )

    if is_default_record(record, zone):
        raise HTTPException(
            status_code=409,
            detail="Default NS and SOA records cannot be deleted",
        )

    try:
        add_change(
            db=db,
            zone_id=zone_id,
            user_id=user_id,
            resource_type="DNS_RECORD",
            resource_id=record.id,
            action="DELETE",
            previous_state=record_snapshot(record),
        )

        db.delete(record)
        db.commit()

    except Exception:
        db.rollback()
        raise