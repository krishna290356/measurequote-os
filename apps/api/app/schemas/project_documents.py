from datetime import datetime
from enum import StrEnum
from uuid import UUID

from pydantic import Field

from app.schemas.common import APIModel


class ProjectDocumentType(StrEnum):
    floor_plan = "Floor Plan"
    site_photo = "Site Photo"
    quotation = "Quotation"
    invoice = "Invoice"
    approval = "Approval"
    contract = "Contract"
    electrical_drawing = "Electrical Drawing"
    plumbing_drawing = "Plumbing Drawing"
    three_d_design = "3D Design"
    material_sample = "Material Sample"
    other = "Other"


class ProjectDocumentCreate(APIModel):
    document_name: str
    document_type: ProjectDocumentType
    storage_path: str
    file_size: int = Field(ge=0)
    mime_type: str
    notes: str | None = None


class ProjectDocumentUpdate(APIModel):
    document_name: str | None = None
    document_type: ProjectDocumentType | None = None
    notes: str | None = None


class ProjectDocumentRead(APIModel):
    id: UUID
    company_id: UUID
    project_id: UUID
    uploaded_by: UUID | None = None
    document_name: str
    document_type: ProjectDocumentType
    storage_path: str
    file_size: int
    mime_type: str
    notes: str | None = None
    created_at: datetime
    updated_at: datetime
