from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import Field

from app.schemas.common import APIModel
from app.schemas.measurements import MeasurementUnit


class BoqItemCreate(APIModel):
    description: str
    unit: MeasurementUnit
    quantity: Decimal = Field(default=Decimal("0"), ge=0)
    rate: Decimal = Field(default=Decimal("0"), ge=0)
    sort_order: int = 0


class BoqItemUpdate(APIModel):
    description: str | None = None
    unit: MeasurementUnit | None = None
    quantity: Decimal | None = Field(default=None, ge=0)
    rate: Decimal | None = Field(default=None, ge=0)
    sort_order: int | None = None


class BoqItemRead(APIModel):
    id: UUID
    company_id: UUID
    project_id: UUID
    source_measurement_row_id: UUID | None = None
    description: str
    unit: MeasurementUnit
    quantity: Decimal
    rate: Decimal
    amount: Decimal
    sort_order: int
    created_at: datetime
    updated_at: datetime

