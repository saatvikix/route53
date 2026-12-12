
from math import ceil

from fastapi import HTTPException
from fastapi.encoders import jsonable_encoder
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session

from app.core.enums import RecordType, ZoneTier, ZoneType
from app.modules.hosted_zones.models import HostedZone
from app.modules.dns_records.models import DNSRecord
from app.modules.tags.models import HostedZoneTag
from app.modules.change_history.service import add_change

from app.modules.hosted_zones.schemas import (
    HostedZoneCreate,
    HostedZoneUpdate,
    HostedZoneResponse,
    HostedZoneDetailResponse,
    HostedZoneListResponse,
)


# Retrieve a zone belonging to the current user
def get_zone(db: Session, user_id: str, zone_id: str):

    zone = db.scalar(
        select(HostedZone).where(
            HostedZone.id == zone_id,
            HostedZone.user_id == user_id,
        )
    )

    if zone is None:
        raise HTTPException(
            status_code=404,
            detail="Hosted zone not found",
        )

    return zone


# Calculate the number of records in a zone
def get_record_count(db: Session, zone_id: str):

    return db.scalar(
        select(func.count())
        .select_from(DNSRecord)
        .where(DNSRecord.hosted_zone_id == zone_id)
    )


# Convert a database object into a list response
def serialize_zone(zone: HostedZone, record_count: int):

    return HostedZoneResponse(
        id=zone.id,
        domain_name=zone.domain_name,
        tier=zone.tier,
        zone_type=zone.zone_type,
        description=zone.description,
        created_by=zone.created_by,
        record_count=record_count,
        created_at=zone.created_at,
        updated_at=zone.updated_at,
    )


# Retrieve complete hosted zone details
def get_zone_details(
    db: Session,
    user_id: str,
    zone_id: str,
):

    zone = get_zone(db, user_id, zone_id)

    ns_record = db.scalar(
        select(DNSRecord).where(
            DNSRecord.hosted_zone_id == zone.id,
            DNSRecord.record_type == RecordType.NS,
            DNSRecord.record_name == zone.domain_name,
        ).order_by(DNSRecord.id)
    )

    base_response = serialize_zone(
        zone,
        get_record_count(db, zone.id),
    )

    return HostedZoneDetailResponse(
        **base_response.model_dump(),
        query_log_enabled=zone.query_log_enabled,
        query_log_destination=zone.query_log_destination,
        change_history_enabled=zone.tier == ZoneTier.ADVANCED,
        name_servers=ns_record.values if ns_record else [],
        tags=zone.tags,
    )


# List, search, filter and paginate hosted zones
def list_zones(
    db: Session,
    user_id: str,
    search: str = "",
    zone_type: ZoneType | None = None,
    page: int = 1,
    page_size: int = 10,
):

    conditions = [
        HostedZone.user_id == user_id
    ]

    if search.strip():
        term = f"%{search.strip()}%"

        conditions.append(
            or_(
                HostedZone.domain_name.ilike(term),
                HostedZone.description.ilike(term),
                HostedZone.id.ilike(term),
            )
        )

    if zone_type is not None:
        conditions.append(
            HostedZone.zone_type == zone_type
        )

    total = db.scalar(
        select(func.count())
        .select_from(HostedZone)
        .where(*conditions)
    )

    record_count = (
        select(func.count())
        .select_from(DNSRecord)
        .where(
            DNSRecord.hosted_zone_id == HostedZone.id
        )
        .correlate(HostedZone)
        .scalar_subquery()
    )

    statement = (
        select(HostedZone, record_count)
        .where(*conditions)
        .order_by(
            HostedZone.domain_name,
            HostedZone.id,
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )

    rows = db.execute(statement).all()

    items = [
        serialize_zone(zone, count)
        for zone, count in rows
    ]

    return HostedZoneListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=ceil(total / page_size),
    )


# Generate simulated default NS and SOA records
def create_default_records(db: Session, zone: HostedZone):

    name_servers = [
        "ns-101.awsdns.example.",
        "ns-202.awsdns.example.",
        "ns-303.awsdns.example.",
        "ns-404.awsdns.example.",
    ]

    ns_record = DNSRecord(
        hosted_zone_id=zone.id,
        record_name=zone.domain_name,
        record_type=RecordType.NS,
        values=name_servers,
        ttl=172800,
    )

    soa_record = DNSRecord(
        hosted_zone_id=zone.id,
        record_name=zone.domain_name,
        record_type=RecordType.SOA,
        values=[
            f"{name_servers[0]} "
            "hostmaster.example. "
            "1 7200 900 1209600 86400"
        ],
        ttl=900,
    )

    db.add_all([ns_record, soa_record])


# Create a hosted zone
def create_zone(
    db: Session,
    user_id: str,
    data: HostedZoneCreate,
):

    try:
        zone = HostedZone(
            user_id=user_id,
            domain_name=data.domain_name,
            zone_type=data.zone_type,
            tier=data.tier,
            change_history_enabled=data.tier == ZoneTier.ADVANCED,
            description=data.description,
        )

        db.add(zone)
        db.flush()

        create_default_records(db, zone)

        for tag in data.tags:
            db.add(
                HostedZoneTag(
                    hosted_zone_id=zone.id,
                    key=tag.key,
                    value=tag.value,
                )
            )

        add_change(
            db=db,
            zone_id=zone.id,
            user_id=user_id,
            resource_type="HOSTED_ZONE",
            resource_id=zone.id,
            action="CREATE",
            new_state={
                **data.model_dump(mode="json", exclude={"tags"}),
                "change_history_enabled": zone.change_history_enabled,
            },
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return get_zone_details(db, user_id, zone.id)


# Update a hosted zone

def update_zone(
    db: Session,
    user_id: str,
    zone_id: str,
    data: HostedZoneUpdate,
):

    zone = get_zone(db, user_id, zone_id)

    updates = data.model_dump(exclude_unset=True)
    enables_history = updates.get("tier", zone.tier) == ZoneTier.ADVANCED
    requested_history = updates.pop("change_history_enabled", enables_history)
    if requested_history != enables_history:
        raise HTTPException(
            status_code=422,
            detail="Change history is enabled automatically for Advanced hosted zones only",
        )
    previous_state = {field: getattr(zone, field) for field in updates}
    if enables_history != (zone.tier == ZoneTier.ADVANCED):
        previous_state["change_history_enabled"] = not enables_history
        updates["change_history_enabled"] = enables_history

    try:
        for field, value in updates.items():
            setattr(zone, field, value)
        zone.change_history_enabled = enables_history

        db.flush()

        if updates and enables_history:
            add_change(
                db=db,
                zone_id=zone.id,
                user_id=user_id,
                resource_type="HOSTED_ZONE",
                resource_id=zone.id,
                action="UPDATE",
                previous_state=jsonable_encoder(previous_state),
                new_state=jsonable_encoder(updates),
            )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return get_zone_details(db, user_id, zone_id)


# Delete a hosted zone
def delete_zone(
    db: Session,
    user_id: str,
    zone_id: str,
):

    zone = get_zone(db, user_id, zone_id)

    for record in zone.records:

        if record.is_protected:
            raise HTTPException(
                status_code=409,
                detail="Hosted zone contains protected records",
            )

        is_default_record = (
            record.record_name == zone.domain_name
            and record.record_type in {
                RecordType.NS,
                RecordType.SOA,
            }
        )

        if not is_default_record:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Delete all non-default records "
                    "before deleting the hosted zone"
                ),
            )

    try:
        db.delete(zone)
        db.commit()

    except Exception:
        db.rollback()
        raise
