from datetime import datetime
from uuid import UUID

from app.schemas.common import APIModel


class ClientBase(APIModel):
    name: str
    email: str | None = None
    phone: str | None = None
    billing_address: str | None = None
    notes: str | None = None


class ClientCreate(ClientBase):
    pass


class ClientUpdate(APIModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    billing_address: str | None = None
    notes: str | None = None


class ClientRead(ClientBase):
    id: UUID
    company_id: UUID
    archived_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

