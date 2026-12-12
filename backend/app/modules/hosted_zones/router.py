
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user
from app.core.enums import ZoneType
from app.modules.auth.models import User

from app.modules.hosted_zones import service

from app.modules.hosted_zones.schemas import (
    HostedZoneCreate,
    HostedZoneUpdate,
    HostedZoneDetailResponse,
    HostedZoneListResponse,
)


router = APIRouter(
    prefix="/api/zones",
    tags=["Hosted Zones"],
)


@router.get(
    "",
    response_model=HostedZoneListResponse,
)
def list_zones(
    search: str = "",
    zone_type: ZoneType | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.list_zones(
        db=db,
        user_id=user.id,
        search=search,
        zone_type=zone_type,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=HostedZoneDetailResponse,
    status_code=201,
)
def create_zone(
    data: HostedZoneCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.create_zone(
        db,
        user.id,
        data,
    )


@router.get(
    "/{zone_id}",
    response_model=HostedZoneDetailResponse,
)
def get_zone(
    zone_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.get_zone_details(
        db,
        user.id,
        zone_id,
    )


@router.patch(
    "/{zone_id}",
    response_model=HostedZoneDetailResponse,
)
def update_zone(
    zone_id: str,
    data: HostedZoneUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.update_zone(
        db,
        user.id,
        zone_id,
        data,
    )


@router.delete(
    "/{zone_id}",
    status_code=204,
    response_class=Response,
    response_model=None,
)
def delete_zone(
    zone_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    service.delete_zone(
        db,
        user.id,
        zone_id,
    )

    return Response(status_code=204)
