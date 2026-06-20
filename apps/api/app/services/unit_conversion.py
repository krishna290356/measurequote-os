from decimal import Decimal


LINEAR_UNITS = {"mm", "cm", "m", "inch", "ft", "rft"}
AREA_UNITS = {"sqmm", "sqinch", "sqm", "sqft"}
COUNT_UNITS = {"nos", "pcs"}

LINEAR_TO_METERS = {
    "mm": Decimal("0.001"),
    "cm": Decimal("0.01"),
    "m": Decimal("1"),
    "inch": Decimal("0.0254"),
    "ft": Decimal("0.3048"),
    "rft": Decimal("0.3048"),
}

AREA_TO_SQM = {
    "sqmm": Decimal("0.000001"),
    "sqinch": Decimal("0.00064516"),
    "sqm": Decimal("1"),
    "sqft": Decimal("0.09290304"),
}


def is_linear_unit(unit: str) -> bool:
    return unit in LINEAR_UNITS


def is_area_unit(unit: str) -> bool:
    return unit in AREA_UNITS


def is_count_unit(unit: str) -> bool:
    return unit in COUNT_UNITS


def convert_linear(value: Decimal, input_unit: str, output_unit: str) -> Decimal:
    if input_unit not in LINEAR_TO_METERS or output_unit not in LINEAR_TO_METERS:
        raise ValueError(f"Cannot convert linear units from {input_unit} to {output_unit}.")
    meters = value * LINEAR_TO_METERS[input_unit]
    return meters / LINEAR_TO_METERS[output_unit]


def convert_area_from_sqm(value: Decimal, output_unit: str) -> Decimal:
    if output_unit not in AREA_TO_SQM:
        raise ValueError(f"Cannot convert area quantity to {output_unit}.")
    return value / AREA_TO_SQM[output_unit]


def convert_volume_from_cubic_meters(value: Decimal, output_unit: str) -> Decimal:
    if output_unit not in LINEAR_TO_METERS:
        raise ValueError(f"Cannot convert volume quantity to cubic {output_unit}.")
    return value / (LINEAR_TO_METERS[output_unit] ** 3)

