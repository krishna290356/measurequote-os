from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from uuid import UUID

from pydantic import Field

from app.schemas.common import APIModel
from app.schemas.measurements import MeasurementUnit


class QuotationStatus(StrEnum):
    draft = "draft"
    sent = "sent"
    accepted = "accepted"
    rejected = "rejected"
    expired = "expired"


class QuotationGenerate(APIModel):
    discount_amount: Decimal = Field(default=Decimal("0"), ge=0)
    tax_percent: Decimal = Field(default=Decimal("0"), ge=0)
    terms: str | None = None
    notes: str | None = None


class QuotationUpdate(APIModel):
    status: QuotationStatus | None = None
    discount_amount: Decimal | None = Field(default=None, ge=0)
    tax_percent: Decimal | None = Field(default=None, ge=0)
    terms: str | None = None
    notes: str | None = None


class QuotationRead(APIModel):
    id: UUID
    company_id: UUID
    project_id: UUID
    quotation_number: str
    version: int
    status: QuotationStatus
    subtotal: Decimal
    discount_amount: Decimal
    tax_percent: Decimal
    tax_amount: Decimal
    total: Decimal
    pdf_url: str | None = None
    pdf_generated_at: datetime | None = None
    terms: str | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class QuotationLineCreate(APIModel):
    boq_item_id: UUID | None = None
    description: str
    unit: MeasurementUnit
    quantity: Decimal = Field(default=Decimal("0"), ge=0)
    rate: Decimal = Field(default=Decimal("0"), ge=0)
    sort_order: int = 0


class QuotationLineUpdate(APIModel):
    boq_item_id: UUID | None = None
    description: str | None = None
    unit: MeasurementUnit | None = None
    quantity: Decimal | None = Field(default=None, ge=0)
    rate: Decimal | None = Field(default=None, ge=0)
    sort_order: int | None = None


class QuotationLineRead(APIModel):
    id: UUID
    company_id: UUID
    quotation_id: UUID
    boq_item_id: UUID | None = None
    description: str
    unit: MeasurementUnit
    quantity: Decimal
    rate: Decimal
    amount: Decimal
    sort_order: int
    created_at: datetime
    updated_at: datetime


class QuotationWithLines(QuotationRead):
    lines: list[QuotationLineRead]

