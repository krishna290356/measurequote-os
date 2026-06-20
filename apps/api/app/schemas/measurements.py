from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from uuid import UUID

from pydantic import Field

from app.schemas.common import APIModel


class MeasurementUnit(StrEnum):
    mm = "mm"
    cm = "cm"
    m = "m"
    inch = "inch"
    ft = "ft"
    sqft = "sqft"
    sqm = "sqm"
    sqmm = "sqmm"
    sqinch = "sqinch"
    rft = "rft"
    nos = "nos"
    pcs = "pcs"


class MeasurementCalculationType(StrEnum):
    area_length_width = "area_length_width"
    area_length_height = "area_length_height"
    wall_area_length_width_height = "wall_area_length_width_height"
    running_length = "running_length"
    manual_quantity = "manual_quantity"
    volume_length_width_height = "volume_length_width_height"


class MeasurementRowBase(APIModel):
    item_name: str
    category: str | None = None
    input_unit: MeasurementUnit
    output_unit: MeasurementUnit
    calculation_type: MeasurementCalculationType
    length: Decimal | None = Field(default=None, ge=0)
    width: Decimal | None = Field(default=None, ge=0)
    height: Decimal | None = Field(default=None, ge=0)
    quantity: Decimal = Field(default=Decimal("1"), ge=0)
    nos: Decimal = Field(default=Decimal("1"), ge=0)
    wastage_percent: Decimal = Field(default=Decimal("0"), ge=0)
    notes: str | None = None


class MeasurementRowCreate(MeasurementRowBase):
    pass


class MeasurementRowUpdate(APIModel):
    item_name: str | None = None
    category: str | None = None
    input_unit: MeasurementUnit | None = None
    output_unit: MeasurementUnit | None = None
    calculation_type: MeasurementCalculationType | None = None
    length: Decimal | None = Field(default=None, ge=0)
    width: Decimal | None = Field(default=None, ge=0)
    height: Decimal | None = Field(default=None, ge=0)
    quantity: Decimal | None = Field(default=None, ge=0)
    nos: Decimal | None = Field(default=None, ge=0)
    wastage_percent: Decimal | None = Field(default=None, ge=0)
    notes: str | None = None


class MeasurementRowRead(MeasurementRowBase):
    id: UUID
    company_id: UUID
    project_id: UUID
    room_id: UUID
    base_quantity: Decimal
    deduction_quantity: Decimal
    final_quantity: Decimal
    created_at: datetime
    updated_at: datetime


class MeasurementDeductionBase(APIModel):
    label: str
    input_unit: MeasurementUnit
    output_unit: MeasurementUnit
    calculation_type: MeasurementCalculationType
    length: Decimal | None = Field(default=None, ge=0)
    width: Decimal | None = Field(default=None, ge=0)
    height: Decimal | None = Field(default=None, ge=0)
    quantity: Decimal = Field(default=Decimal("1"), ge=0)


class MeasurementDeductionCreate(MeasurementDeductionBase):
    pass


class MeasurementDeductionUpdate(APIModel):
    label: str | None = None
    input_unit: MeasurementUnit | None = None
    output_unit: MeasurementUnit | None = None
    calculation_type: MeasurementCalculationType | None = None
    length: Decimal | None = Field(default=None, ge=0)
    width: Decimal | None = Field(default=None, ge=0)
    height: Decimal | None = Field(default=None, ge=0)
    quantity: Decimal | None = Field(default=None, ge=0)


class MeasurementDeductionRead(MeasurementDeductionBase):
    id: UUID
    company_id: UUID
    measurement_row_id: UUID
    deduction_quantity: Decimal
    created_at: datetime
    updated_at: datetime


class MeasurementHistoryRead(APIModel):
    id: UUID
    company_id: UUID
    project_id: UUID
    measurement_row_id: UUID | None = None
    measurement_deduction_id: UUID | None = None
    entity_type: str
    action: str
    old_values: dict | None = None
    new_values: dict | None = None
    changed_at: datetime
    changed_by: UUID | None = None

