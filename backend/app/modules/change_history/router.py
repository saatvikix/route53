
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_db,
    get_current_user,
)

from app.modules.auth.models import User
from app.modules.change_history import service

from app.modules.change_history.schemas import (
    ChangeHistoryListResponse,
)


router = APIRouter(
    prefix="/api/zones/{zone_id}/changes",
    tags=["Change History"],
)


@router.get(
    "",
    response_model=ChangeHistoryListResponse,
)
def list_changes(
    zone_id: str,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):

    return service.list_changes(
        db,
        user.id,
        zone_id,
        page,
        page_size,
    )
