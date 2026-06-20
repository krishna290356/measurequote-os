from decimal import Decimal, ROUND_HALF_UP

from app.services.unit_conversion import (
    convert_area_from_sqm,
    convert_linear,
    convert_volume_from_cubic_meters,
    is_area_unit,
    is_count_unit,
    is_linear_unit,
)

THREE_PLACES = Decimal("0.001")


def quantize_quantity(value: Decimal) -> Decimal:
    return value.quantize(THREE_PLACES, rounding=ROUND_HALF_UP)


def _require_dimension(name: str, value: Decimal | None) -> Decimal:
    if value is None:
        raise ValueError(f"{name} is required for this calculation type.")
    if value < 0:
        raise ValueError(f"{name} cannot be negative.")
    return value


def _validate_non_negative(name: str, value: Decimal) -> None:
    if value < 0:
        raise ValueError(f"{name} cannot be negative.")


def validate_unit_combination(
    calculation_type: str,
    input_unit: str,
    output_unit: str,
) -> None:
    if calculation_type in {
        "area_length_width",
        "area_length_height",
        "wall_area_length_width_height",
    }:
        if not is_linear_unit(input_unit) or not is_area_unit(output_unit):
            raise ValueError(
                f"{calculation_type} requires a linear input unit and an area output unit."
            )
        return

    if calculation_type == "running_length":
        if not is_linear_unit(input_unit) or not is_linear_unit(output_unit):
            raise ValueError("running_length requires linear input and output units.")
        return

    if calculation_type == "manual_quantity":
        if input_unit != output_unit:
            raise ValueError("manual_quantity requires matching input and output units.")
        if not (is_count_unit(output_unit) or is_linear_unit(output_unit) or is_area_unit(output_unit)):
            raise ValueError("manual_quantity requires a supported output unit.")
        return

    if calculation_type == "volume_length_width_height":
        if not is_linear_unit(input_unit) or not is_linear_unit(output_unit):
            raise ValueError(
                "volume_length_width_height requires linear units; output is interpreted as cubic output unit."
            )
        return

    raise ValueError(f"Unsupported calculation type: {calculation_type}.")


def calculate_base_quantity(
    *,
    calculation_type: str,
    input_unit: str,
    output_unit: str,
    length: Decimal | None,
    width: Decimal | None,
    height: Decimal | None,
    quantity: Decimal,
    nos: Decimal,
) -> Decimal:
    _validate_non_negative("quantity", quantity)
    _validate_non_negative("nos", nos)
    validate_unit_combination(calculation_type, input_unit, output_unit)

    multiplier = quantity * nos

    if calculation_type == "area_length_width":
        length_value = _require_dimension("length", length)
        width_value = _require_dimension("width", width)
        area_sqm = (
            convert_linear(length_value, input_unit, "m")
            * convert_linear(width_value, input_unit, "m")
        )
        return quantize_quantity(convert_area_from_sqm(area_sqm, output_unit) * multiplier)

    if calculation_type == "area_length_height":
        length_value = _require_dimension("length", length)
        height_value = _require_dimension("height", height)
        area_sqm = (
            convert_linear(length_value, input_unit, "m")
            * convert_linear(height_value, input_unit, "m")
        )
        return quantize_quantity(convert_area_from_sqm(area_sqm, output_unit) * multiplier)

    if calculation_type == "wall_area_length_width_height":
        length_value = _require_dimension("length", length)
        width_value = _require_dimension("width", width)
        height_value = _require_dimension("height", height)
        perimeter_m = Decimal("2") * (
            convert_linear(length_value, input_unit, "m")
            + convert_linear(width_value, input_unit, "m")
        )
        area_sqm = perimeter_m * convert_linear(height_value, input_unit, "m")
        return quantize_quantity(convert_area_from_sqm(area_sqm, output_unit) * multiplier)

    if calculation_type == "running_length":
        length_value = _require_dimension("length", length)
        return quantize_quantity(convert_linear(length_value, input_unit, output_unit) * multiplier)

    if calculation_type == "manual_quantity":
        return quantize_quantity(multiplier)

    if calculation_type == "volume_length_width_height":
        length_value = _require_dimension("length", length)
        width_value = _require_dimension("width", width)
        height_value = _require_dimension("height", height)
        volume_cubic_meters = (
            convert_linear(length_value, input_unit, "m")
            * convert_linear(width_value, input_unit, "m")
            * convert_linear(height_value, input_unit, "m")
        )
        return quantize_quantity(
            convert_volume_from_cubic_meters(volume_cubic_meters, output_unit) * multiplier
        )

    raise ValueError(f"Unsupported calculation type: {calculation_type}.")


def calculate_final_quantity(
    *,
    base_quantity: Decimal,
    deduction_quantity: Decimal,
    wastage_percent: Decimal,
) -> Decimal:
    _validate_non_negative("base_quantity", base_quantity)
    _validate_non_negative("deduction_quantity", deduction_quantity)
    _validate_non_negative("wastage_percent", wastage_percent)
    after_deductions = max(base_quantity - deduction_quantity, Decimal("0"))
    wastage_multiplier = Decimal("1") + (wastage_percent / Decimal("100"))
    return quantize_quantity(after_deductions * wastage_multiplier)
