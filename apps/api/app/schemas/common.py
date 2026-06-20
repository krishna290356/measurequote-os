from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UnitSystem(StrEnum):
    metric = "metric"
    imperial = "imperial"


class CompanyRole(StrEnum):
    owner = "owner"
    admin = "admin"
    estimator = "estimator"
    viewer = "viewer"


class ProjectStatus(StrEnum):
    draft = "draft"
    measuring = "measuring"
    quoted = "quoted"
    approved = "approved"
    completed = "completed"
    archived = "archived"


class MessageResponse(APIModel):
    message: str


class IdResponse(APIModel):
    id: UUID

