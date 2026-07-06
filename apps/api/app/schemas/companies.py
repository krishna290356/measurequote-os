from datetime import datetime
from uuid import UUID

from pydantic import ConfigDict

from app.schemas.common import APIModel, UnitSystem


class CompanyBase(APIModel):
    name: str
    legal_name: str | None = None
    email: str | None = None
    phone: str | None = None
    website: str | None = None
    address: str | None = None
    gst_number: str | None = None
    logo_url: str | None = None
    digital_seal_url: str | None = None
    bank_account_holder: str | None = None
    bank_name: str | None = None
    bank_account_number: str | None = None
    bank_ifsc: str | None = None
    bank_branch: str | None = None
    upi_id: str | None = None
    upi_qr_url: str | None = None
    default_terms: str | None = None
    default_notes: str | None = None
    default_unit_system: UnitSystem = UnitSystem.metric
    currency_code: str = "INR"


class CompanyCreate(CompanyBase):
    pass


class CompanyUpdate(APIModel):
    model_config = ConfigDict(from_attributes=True, extra="allow")

    name: str | None = None
    legal_name: str | None = None
    email: str | None = None
    phone: str | None = None
    website: str | None = None
    address: str | None = None
    gst_number: str | None = None
    logo_url: str | None = None
    digital_seal_url: str | None = None
    bank_account_holder: str | None = None
    bank_name: str | None = None
    bank_account_number: str | None = None
    bank_ifsc: str | None = None
    bank_branch: str | None = None
    upi_id: str | None = None
    upi_qr_url: str | None = None
    default_terms: str | None = None
    default_notes: str | None = None
    default_unit_system: UnitSystem | None = None
    currency_code: str | None = None


class CompanyRead(CompanyBase):
    id: UUID
    created_at: datetime
    updated_at: datetime
