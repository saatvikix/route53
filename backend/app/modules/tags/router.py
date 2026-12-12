
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user
from app.modules.auth.models import User

from app.modules.tags import service
from app.modules.tags.schemas import (
    TagCreate,
    TagUpdate,
    TagResponse,
)


router = APIRouter(
    prefix="/api/zones/{zone_id}/tags",
    tags=["Hosted Zone Tags"],
)


@router.get("", response_model=list[TagResponse])
def list_tags(
    zone_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.list_tags(db, user.id, zone_id)


@router.post(
    "",
    response_model=TagResponse,
    status_code=201,
)
def create_tag(
    zone_id: str,
    data: TagCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.create_tag(
        db, user.id, zone_id, data
    )


@router.patch(
    "/{tag_id}",
    response_model=TagResponse,
)
def update_tag(
    zone_id: str,
    tag_id: str,
    data: TagUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.update_tag(
        db, user.id, zone_id, tag_id, data
    )


@router.delete(
    "/{tag_id}",
    status_code=204,
    response_class=Response,
    response_model=None,
)
def delete_tag(
    zone_id: str,
    tag_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    service.delete_tag(
        db, user.id, zone_id, tag_id
    )

    return Response(status_code=204)
