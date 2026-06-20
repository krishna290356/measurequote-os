from datetime import datetime
from uuid import UUID

from app.schemas.common import APIModel, ProjectStatus


class ProjectBase(APIModel):
    client_id: UUID
    name: str
    project_type: str | None = None
    site_address: str | None = None
    status: ProjectStatus = ProjectStatus.draft
    notes: str | None = None


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(APIModel):
    client_id: UUID | None = None
    name: str | None = None
    project_type: str | None = None
    site_address: str | None = None
    status: ProjectStatus | None = None
    notes: str | None = None


class ProjectRead(ProjectBase):
    id: UUID
    company_id: UUID
    created_at: datetime
    updated_at: datetime

