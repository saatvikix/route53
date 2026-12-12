
from datetime import datetime

from app.core.schemas import ORMResponse, PaginatedResponse


class ChangeHistoryResponse(ORMResponse):
    id: str
    hosted_zone_id: str
    user_id: str

    resource_type: str
    resource_id: str
    action: str

    previous_state: dict | None
    new_state: dict | None

    status: str | None

    created_at: datetime


ChangeHistoryListResponse = PaginatedResponse[ChangeHistoryResponse]
