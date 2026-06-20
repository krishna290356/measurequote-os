from datetime import datetime
from uuid import UUID

from app.schemas.common import APIModel


class RoomBase(APIModel):
    name: str
    level: str | None = None
    sort_order: int = 0
    notes: str | None = None


class RoomCreate(RoomBase):
    pass


class RoomUpdate(APIModel):
    name: str | None = None
    level: str | None = None
    sort_order: int | None = None
    notes: str | None = None


class RoomRead(RoomBase):
    id: UUID
    company_id: UUID
    project_id: UUID
    created_at: datetime
    updated_at: datetime

