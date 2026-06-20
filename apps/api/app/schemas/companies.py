from datetime import datetime
from uuid import UUID

from app.schemas.common import APIModel, UnitSystem


class CompanyBase(APIModel):
    name: str
    legal_name: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    tax_label: str | None = None
    logo_url: str | None = None
    default_unit_system: UnitSystem = UnitSystem.metric
    currency_code: str = "INR"


class CompanyCreate(CompanyBase):
    pass


class CompanyUpdate(APIModel):
    name: str | None = None
    legal_name: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    tax_label: str | None = None
    logo_url: str | None = None
    default_unit_system: UnitSystem | None = None
    currency_code: str | None = None


class CompanyRead(CompanyBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

