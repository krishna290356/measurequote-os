from datetime import datetime
from uuid import UUID

from app.schemas.common import APIModel, CompanyRole


class CompanyMemberCreate(APIModel):
    user_id: UUID
    role: CompanyRole = CompanyRole.viewer


class CompanyMemberUpdate(APIModel):
    role: CompanyRole


class CompanyMemberRead(APIModel):
    id: UUID
    company_id: UUID
    user_id: UUID
    role: CompanyRole
    created_at: datetime

