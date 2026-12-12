
from fastapi import HTTPException
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.tags.models import HostedZoneTag
from app.modules.tags.schemas import TagCreate, TagUpdate
from app.modules.hosted_zones.service import get_zone
from app.modules.change_history.service import add_change


# Retrieve all tags belonging to a hosted zone
def list_tags(
    db: Session,
    user_id: str,
    zone_id: str,
):
    get_zone(db, user_id, zone_id)

    return db.scalars(
        select(HostedZoneTag)
        .where(
            HostedZoneTag.hosted_zone_id == zone_id
        )
        .order_by(HostedZoneTag.key)
    ).all()


# Retrieve a specific tag
def get_tag(
    db: Session,
    user_id: str,
    zone_id: str,
    tag_id: str,
):
    get_zone(db, user_id, zone_id)

    tag = db.scalar(
        select(HostedZoneTag).where(
            HostedZoneTag.id == tag_id,
            HostedZoneTag.hosted_zone_id == zone_id,
        )
    )

    if tag is None:
        raise HTTPException(
            status_code=404,
            detail="Tag not found",
        )

    return tag


# Create a hosted zone tag
def create_tag(
    db: Session,
    user_id: str,
    zone_id: str,
    data: TagCreate,
):
    get_zone(db, user_id, zone_id)

    count = db.scalar(
        select(func.count())
        .select_from(HostedZoneTag)
        .where(
            HostedZoneTag.hosted_zone_id == zone_id
        )
    )

    if count >= 50:
        raise HTTPException(
            status_code=409,
            detail="A hosted zone can have at most 50 tags",
        )

    existing = db.scalar(
        select(HostedZoneTag).where(
            HostedZoneTag.hosted_zone_id == zone_id,
            HostedZoneTag.key == data.key,
        )
    )

    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="A tag with this key already exists",
        )

    tag = HostedZoneTag(
        hosted_zone_id=zone_id,
        key=data.key,
        value=data.value,
    )

    try:
        db.add(tag)
        db.flush()

        add_change(
            db=db,
            zone_id=zone_id,
            user_id=user_id,
            resource_type="TAG",
            resource_id=tag.id,
            action="CREATE",
            new_state={
                "key": tag.key,
                "value": tag.value,
            },
        )

        db.commit()

    except IntegrityError as error:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Conflicting tag",
        ) from error

    except Exception:
        db.rollback()
        raise

    return tag


# Update a tag value
def update_tag(
    db: Session,
    user_id: str,
    zone_id: str,
    tag_id: str,
    data: TagUpdate,
):
    tag = get_tag(
        db, user_id, zone_id, tag_id
    )

    previous_state = {
        "key": tag.key,
        "value": tag.value,
    }

    try:
        tag.value = data.value

        add_change(
            db=db,
            zone_id=zone_id,
            user_id=user_id,
            resource_type="TAG",
            resource_id=tag.id,
            action="UPDATE",
            previous_state=previous_state,
            new_state={
                "key": tag.key,
                "value": tag.value,
            },
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return tag


# Delete a hosted zone tag
def delete_tag(
    db: Session,
    user_id: str,
    zone_id: str,
    tag_id: str,
):
    tag = get_tag(
        db, user_id, zone_id, tag_id
    )

    try:
        add_change(
            db=db,
            zone_id=zone_id,
            user_id=user_id,
            resource_type="TAG",
            resource_id=tag.id,
            action="DELETE",
            previous_state={
                "key": tag.key,
                "value": tag.value,
            },
        )

        db.delete(tag)
        db.commit()

    except Exception:
        db.rollback()
        raise
