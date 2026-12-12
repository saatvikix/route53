
from math import ceil

from fastapi import HTTPException
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.core.enums import ZoneTier
from app.modules.change_history.models import ChangeHistory

from app.modules.change_history.schemas import (
    ChangeHistoryResponse,
    ChangeHistoryListResponse,
)

from app.modules.hosted_zones.models import HostedZone


def add_change(
    db: Session,
    zone_id: str,
    user_id: str,
    resource_type: str,
    resource_id: str,
    action: str,
    previous_state: dict | None = None,
    new_state: dict | None = None,
):

    zone = db.get(HostedZone, zone_id)

    if zone is None:
        return

    if zone.tier != ZoneTier.ADVANCED:
        return

    change = ChangeHistory(
        hosted_zone_id=zone_id,
        user_id=user_id,
        resource_type=resource_type,
        resource_id=resource_id,
        action=action,
        previous_state=previous_state,
        new_state=new_state,
        status="INSYNC",
    )

    db.add(change)


def list_changes(
    db: Session,
    user_id: str,
    zone_id: str,
    page: int = 1,
    page_size: int = 10,
):

    from app.modules.hosted_zones.service import get_zone

    zone = get_zone(db, user_id, zone_id)
    if zone.tier != ZoneTier.ADVANCED:
        raise HTTPException(status_code=403, detail="Change history requires the Advanced tier")

    conditions = [
        ChangeHistory.hosted_zone_id == zone_id
    ]

    total = db.scalar(
        select(func.count())
        .select_from(ChangeHistory)
        .where(*conditions)
    )

    changes = db.scalars(
        select(ChangeHistory)
        .where(*conditions)
        .order_by(
            ChangeHistory.created_at.desc(),
            ChangeHistory.id.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return ChangeHistoryListResponse(
        items=[
            ChangeHistoryResponse.model_validate(change)
            for change in changes
        ],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=ceil(total / page_size),
    )
