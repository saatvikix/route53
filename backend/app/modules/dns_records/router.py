
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user
from app.core.enums import RecordType, RoutingPolicy

from app.modules.auth.models import User
from app.modules.dns_records import service

from app.modules.dns_records.schemas import (
    RecordCreate,
    RecordUpdate,
    RecordResponse,
    RecordListResponse,
    RecordBatchCreate,
    RecordProtectionUpdate,
)


router = APIRouter(
    prefix="/api/zones/{zone_id}/records",
    tags=["DNS Records"],
)


@router.get(
    "",
    response_model=RecordListResponse,
)
def list_records(
    zone_id: str,
    search: str = "",
    record_type: RecordType | None = None,
    routing_policy: RoutingPolicy | None = None,
    is_alias: bool | None = None,
    is_protected: bool | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.list_records(
        db=db,
        user_id=user.id,
        zone_id=zone_id,
        search=search,
        record_type=record_type,
        routing_policy=routing_policy,
        is_alias=is_alias,
        is_protected=is_protected,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=RecordResponse,
    status_code=201,
)
def create_record(
    zone_id: str,
    data: RecordCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.create_record(
        db,
        user.id,
        zone_id,
        data,
    )


@router.post(
    "/batch",
    response_model=list[RecordResponse],
    status_code=201,
)
def create_records_batch(
    zone_id: str,
    data: RecordBatchCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.create_records_batch(
        db,
        user.id,
        zone_id,
        data,
    )


@router.get(
    "/{record_id}",
    response_model=RecordResponse,
)
def get_record(
    zone_id: str,
    record_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.get_record(
        db,
        user.id,
        zone_id,
        record_id,
    )


@router.patch(
    "/{record_id}",
    response_model=RecordResponse,
)
def update_record(
    zone_id: str,
    record_id: str,
    data: RecordUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.update_record(
        db,
        user.id,
        zone_id,
        record_id,
        data,
    )


@router.patch(
    "/{record_id}/protection",
    response_model=RecordResponse,
)
def update_record_protection(
    zone_id: str,
    record_id: str,
    data: RecordProtectionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.update_record_protection(
        db,
        user.id,
        zone_id,
        record_id,
        data,
    )


@router.delete(
    "/{record_id}",
    status_code=204,
    response_class=Response,
    response_model=None,
)
def delete_record(
    zone_id: str,
    record_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    service.delete_record(
        db,
        user.id,
        zone_id,
        record_id,
    )

    return Response(status_code=204)
