import json
from decimal import Decimal
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import build_update_statement, row_to_dict
from app.schemas.measurements import (
    MeasurementDeductionCreate,
    MeasurementDeductionRead,
    MeasurementDeductionUpdate,
    MeasurementHistoryRead,
    MeasurementRowCreate,
    MeasurementRowRead,
    MeasurementRowUpdate,
)
from app.services.authorization import (
    require_company_member,
    require_project_in_company,
    require_room_in_project,
)
from app.services.calculation_service import calculate_base_quantity, calculate_final_quantity

router = APIRouter(prefix="/companies/{company_id}/projects/{project_id}", tags=["measurements"])

WritableCompanyRoles = ("owner", "admin", "estimator")
MEASUREMENT_ROW_FIELDS = {
    "item_name",
    "category",
    "input_unit",
    "output_unit",
    "calculation_type",
    "length",
    "width",
    "height",
    "quantity",
    "nos",
    "wastage_percent",
    "notes",
}
DEDUCTION_FIELDS = {
    "label",
    "input_unit",
    "output_unit",
    "calculation_type",
    "length",
    "width",
    "height",
    "quantity",
}


def _json_dumps(values: dict[str, Any] | None) -> str | None:
    if values is None:
        return None
    return json.dumps(values, default=str)


def _validation_error(exc: ValueError) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail={"code": "invalid_measurement", "message": str(exc)},
    )


def _calculation_payload(data: dict[str, Any]) -> dict[str, Any]:
    return {
        "calculation_type": str(data["calculation_type"]),
        "input_unit": str(data["input_unit"]),
        "output_unit": str(data["output_unit"]),
        "length": data.get("length"),
        "width": data.get("width"),
        "height": data.get("height"),
        "quantity": data.get("quantity", Decimal("1")),
        "nos": data.get("nos", Decimal("1")),
    }


def _deduction_calculation_payload(data: dict[str, Any]) -> dict[str, Any]:
    payload = _calculation_payload(data)
    payload["nos"] = Decimal("1")
    return payload


async def _insert_history(
    session: AsyncSession,
    *,
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID | None,
    measurement_deduction_id: UUID | None,
    entity_type: str,
    action: str,
    old_values: dict[str, Any] | None,
    new_values: dict[str, Any] | None,
    changed_by: str,
) -> None:
    await session.execute(
        text(
            """
            insert into measurement_history (
              company_id, project_id, measurement_row_id, measurement_deduction_id,
              entity_type, action, old_values, new_values, changed_by
            )
            values (
              :company_id, :project_id, :measurement_row_id, :measurement_deduction_id,
              :entity_type, :action, cast(:old_values as jsonb), cast(:new_values as jsonb),
              :changed_by
            )
            """
        ),
        {
            "company_id": company_id,
            "project_id": project_id,
            "measurement_row_id": measurement_row_id,
            "measurement_deduction_id": measurement_deduction_id,
            "entity_type": entity_type,
            "action": action,
            "old_values": _json_dumps(old_values),
            "new_values": _json_dumps(new_values),
            "changed_by": changed_by,
        },
    )


async def _get_measurement_row(
    session: AsyncSession,
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID,
) -> dict[str, Any]:
    result = await session.execute(
        text(
            """
            select *
            from measurement_rows
            where id = :measurement_row_id
              and company_id = :company_id
              and project_id = :project_id
            """
        ),
        {
            "measurement_row_id": measurement_row_id,
            "company_id": company_id,
            "project_id": project_id,
        },
    )
    row = row_to_dict(result.mappings().one_or_none())
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Measurement row was not found."},
        )
    return row


async def _get_deduction(
    session: AsyncSession,
    company_id: UUID,
    project_id: UUID,
    deduction_id: UUID,
) -> dict[str, Any]:
    result = await session.execute(
        text(
            """
            select md.*
            from measurement_deductions md
            inner join measurement_rows mr on mr.id = md.measurement_row_id
            where md.id = :deduction_id
              and md.company_id = :company_id
              and mr.project_id = :project_id
            """
        ),
        {"deduction_id": deduction_id, "company_id": company_id, "project_id": project_id},
    )
    deduction = row_to_dict(result.mappings().one_or_none())
    if deduction is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Measurement deduction was not found."},
        )
    return deduction


async def _sum_deductions(session: AsyncSession, measurement_row_id: UUID) -> Decimal:
    result = await session.execute(
        text(
            """
            select coalesce(sum(deduction_quantity), 0)
            from measurement_deductions
            where measurement_row_id = :measurement_row_id
            """
        ),
        {"measurement_row_id": measurement_row_id},
    )
    return result.scalar_one()


async def _recalculate_measurement_row(
    session: AsyncSession,
    *,
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID,
    changed_by: str,
) -> dict[str, Any]:
    old_row = await _get_measurement_row(session, company_id, project_id, measurement_row_id)
    deduction_quantity = await _sum_deductions(session, measurement_row_id)
    final_quantity = calculate_final_quantity(
        base_quantity=old_row["base_quantity"],
        deduction_quantity=deduction_quantity,
        wastage_percent=old_row["wastage_percent"],
    )
    result = await session.execute(
        text(
            """
            update measurement_rows
            set deduction_quantity = :deduction_quantity,
                final_quantity = :final_quantity,
                updated_at = now()
            where id = :measurement_row_id
              and company_id = :company_id
              and project_id = :project_id
            returning *
            """
        ),
        {
            "measurement_row_id": measurement_row_id,
            "company_id": company_id,
            "project_id": project_id,
            "deduction_quantity": deduction_quantity,
            "final_quantity": final_quantity,
        },
    )
    new_row = row_to_dict(result.mappings().one())
    await _insert_history(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=measurement_row_id,
        measurement_deduction_id=None,
        entity_type="measurement_row",
        action="update",
        old_values=old_row,
        new_values=new_row,
        changed_by=changed_by,
    )
    return new_row


@router.get("/measurements", response_model=list[MeasurementRowRead])
async def list_measurements(
    company_id: UUID,
    project_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    room_id: UUID | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict[str, Any]]:
    await require_company_member(session, company_id, current_user.id)
    await require_project_in_company(session, company_id, project_id)
    room_filter = "and room_id = :room_id" if room_id else ""
    result = await session.execute(
        text(
            f"""
            select *
            from measurement_rows
            where company_id = :company_id
              and project_id = :project_id
              {room_filter}
            order by created_at asc
            limit :limit offset :offset
            """
        ),
        {
            "company_id": company_id,
            "project_id": project_id,
            "room_id": room_id,
            "limit": limit,
            "offset": offset,
        },
    )
    return [dict(row) for row in result.mappings().all()]


@router.post(
    "/rooms/{room_id}/measurements",
    response_model=MeasurementRowRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_measurement(
    company_id: UUID,
    project_id: UUID,
    room_id: UUID,
    payload: MeasurementRowCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_room_in_project(session, company_id, project_id, room_id)
    data = payload.model_dump(mode="python")
    try:
        base_quantity = calculate_base_quantity(**_calculation_payload(data))
        final_quantity = calculate_final_quantity(
            base_quantity=base_quantity,
            deduction_quantity=Decimal("0"),
            wastage_percent=data["wastage_percent"],
        )
    except ValueError as exc:
        raise _validation_error(exc) from exc

    result = await session.execute(
        text(
            """
            insert into measurement_rows (
              company_id, project_id, room_id, item_name, category, input_unit, output_unit,
              calculation_type, length, width, height, quantity, nos, base_quantity,
              deduction_quantity, wastage_percent, final_quantity, notes
            )
            values (
              :company_id, :project_id, :room_id, :item_name, :category, :input_unit, :output_unit,
              :calculation_type, :length, :width, :height, :quantity, :nos, :base_quantity,
              0, :wastage_percent, :final_quantity, :notes
            )
            returning *
            """
        ),
        {
            "company_id": company_id,
            "project_id": project_id,
            "room_id": room_id,
            **data,
            "base_quantity": base_quantity,
            "final_quantity": final_quantity,
        },
    )
    row = row_to_dict(result.mappings().one())
    await _insert_history(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=row["id"],
        measurement_deduction_id=None,
        entity_type="measurement_row",
        action="create",
        old_values=None,
        new_values=row,
        changed_by=current_user.id,
    )
    await session.commit()
    return row


@router.get("/measurements/{measurement_row_id}", response_model=MeasurementRowRead)
async def get_measurement(
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id)
    return await _get_measurement_row(session, company_id, project_id, measurement_row_id)


@router.patch("/measurements/{measurement_row_id}", response_model=MeasurementRowRead)
async def update_measurement(
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID,
    payload: MeasurementRowUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    old_row = await _get_measurement_row(session, company_id, project_id, measurement_row_id)
    updates = payload.model_dump(mode="python", exclude_unset=True)
    if not updates:
        return old_row

    merged = {**old_row, **updates}
    try:
        base_quantity = calculate_base_quantity(**_calculation_payload(merged))
        deduction_quantity = await _sum_deductions(session, measurement_row_id)
        final_quantity = calculate_final_quantity(
            base_quantity=base_quantity,
            deduction_quantity=deduction_quantity,
            wastage_percent=merged["wastage_percent"],
        )
    except ValueError as exc:
        raise _validation_error(exc) from exc

    data = {
        **{key: value for key, value in updates.items() if key in MEASUREMENT_ROW_FIELDS},
        "base_quantity": base_quantity,
        "deduction_quantity": deduction_quantity,
        "final_quantity": final_quantity,
    }
    result = await session.execute(
        text(
            build_update_statement(
                "measurement_rows",
                list(data.keys()),
                "id = :measurement_row_id and company_id = :company_id and project_id = :project_id",
            )
        ),
        {
            **data,
            "measurement_row_id": measurement_row_id,
            "company_id": company_id,
            "project_id": project_id,
        },
    )
    new_row = row_to_dict(result.mappings().one())
    await _insert_history(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=measurement_row_id,
        measurement_deduction_id=None,
        entity_type="measurement_row",
        action="update",
        old_values=old_row,
        new_values=new_row,
        changed_by=current_user.id,
    )
    await session.commit()
    return new_row


@router.delete("/measurements/{measurement_row_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_measurement(
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    old_row = await _get_measurement_row(session, company_id, project_id, measurement_row_id)
    await _insert_history(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=measurement_row_id,
        measurement_deduction_id=None,
        entity_type="measurement_row",
        action="delete",
        old_values=old_row,
        new_values=None,
        changed_by=current_user.id,
    )
    await session.execute(
        text(
            """
            delete from measurement_rows
            where id = :measurement_row_id
              and company_id = :company_id
              and project_id = :project_id
            """
        ),
        {
            "measurement_row_id": measurement_row_id,
            "company_id": company_id,
            "project_id": project_id,
        },
    )
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/measurements/{measurement_row_id}/deductions",
    response_model=list[MeasurementDeductionRead],
)
async def list_deductions(
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> list[dict[str, Any]]:
    await require_company_member(session, company_id, current_user.id)
    await _get_measurement_row(session, company_id, project_id, measurement_row_id)
    result = await session.execute(
        text(
            """
            select *
            from measurement_deductions
            where company_id = :company_id
              and measurement_row_id = :measurement_row_id
            order by created_at asc
            """
        ),
        {"company_id": company_id, "measurement_row_id": measurement_row_id},
    )
    return [dict(row) for row in result.mappings().all()]


@router.post(
    "/measurements/{measurement_row_id}/deductions",
    response_model=MeasurementDeductionRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_deduction(
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID,
    payload: MeasurementDeductionCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await _get_measurement_row(session, company_id, project_id, measurement_row_id)
    data = payload.model_dump(mode="python")
    try:
        deduction_quantity = calculate_base_quantity(**_deduction_calculation_payload(data))
    except ValueError as exc:
        raise _validation_error(exc) from exc

    result = await session.execute(
        text(
            """
            insert into measurement_deductions (
              company_id, measurement_row_id, label, input_unit, output_unit, calculation_type,
              length, width, height, quantity, deduction_quantity
            )
            values (
              :company_id, :measurement_row_id, :label, :input_unit, :output_unit,
              :calculation_type, :length, :width, :height, :quantity, :deduction_quantity
            )
            returning *
            """
        ),
        {
            "company_id": company_id,
            "measurement_row_id": measurement_row_id,
            **data,
            "deduction_quantity": deduction_quantity,
        },
    )
    deduction = row_to_dict(result.mappings().one())
    await _insert_history(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=measurement_row_id,
        measurement_deduction_id=deduction["id"],
        entity_type="measurement_deduction",
        action="create",
        old_values=None,
        new_values=deduction,
        changed_by=current_user.id,
    )
    await _recalculate_measurement_row(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=measurement_row_id,
        changed_by=current_user.id,
    )
    await session.commit()
    return deduction


@router.get("/deductions/{deduction_id}", response_model=MeasurementDeductionRead)
async def get_deduction(
    company_id: UUID,
    project_id: UUID,
    deduction_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id)
    return await _get_deduction(session, company_id, project_id, deduction_id)


@router.patch("/deductions/{deduction_id}", response_model=MeasurementDeductionRead)
async def update_deduction(
    company_id: UUID,
    project_id: UUID,
    deduction_id: UUID,
    payload: MeasurementDeductionUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    old_deduction = await _get_deduction(session, company_id, project_id, deduction_id)
    updates = payload.model_dump(mode="python", exclude_unset=True)
    if not updates:
        return old_deduction

    merged = {**old_deduction, **updates}
    try:
        deduction_quantity = calculate_base_quantity(**_deduction_calculation_payload(merged))
    except ValueError as exc:
        raise _validation_error(exc) from exc

    data = {
        **{key: value for key, value in updates.items() if key in DEDUCTION_FIELDS},
        "deduction_quantity": deduction_quantity,
    }
    result = await session.execute(
        text(
            build_update_statement(
                "measurement_deductions",
                list(data.keys()),
                "id = :deduction_id and company_id = :company_id",
            )
        ),
        {**data, "deduction_id": deduction_id, "company_id": company_id},
    )
    new_deduction = row_to_dict(result.mappings().one())
    await _insert_history(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=new_deduction["measurement_row_id"],
        measurement_deduction_id=deduction_id,
        entity_type="measurement_deduction",
        action="update",
        old_values=old_deduction,
        new_values=new_deduction,
        changed_by=current_user.id,
    )
    await _recalculate_measurement_row(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=new_deduction["measurement_row_id"],
        changed_by=current_user.id,
    )
    await session.commit()
    return new_deduction


@router.delete("/deductions/{deduction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_deduction(
    company_id: UUID,
    project_id: UUID,
    deduction_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    old_deduction = await _get_deduction(session, company_id, project_id, deduction_id)
    measurement_row_id = old_deduction["measurement_row_id"]
    await _insert_history(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=measurement_row_id,
        measurement_deduction_id=deduction_id,
        entity_type="measurement_deduction",
        action="delete",
        old_values=old_deduction,
        new_values=None,
        changed_by=current_user.id,
    )
    await session.execute(
        text(
            """
            delete from measurement_deductions
            where id = :deduction_id
              and company_id = :company_id
            """
        ),
        {"deduction_id": deduction_id, "company_id": company_id},
    )
    await _recalculate_measurement_row(
        session,
        company_id=company_id,
        project_id=project_id,
        measurement_row_id=measurement_row_id,
        changed_by=current_user.id,
    )
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/measurements/{measurement_row_id}/history",
    response_model=list[MeasurementHistoryRead],
)
async def list_measurement_history(
    company_id: UUID,
    project_id: UUID,
    measurement_row_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict[str, Any]]:
    await require_company_member(session, company_id, current_user.id)
    await _get_measurement_row(session, company_id, project_id, measurement_row_id)
    result = await session.execute(
        text(
            """
            select *
            from measurement_history
            where company_id = :company_id
              and project_id = :project_id
              and measurement_row_id = :measurement_row_id
            order by changed_at desc
            limit :limit offset :offset
            """
        ),
        {
            "company_id": company_id,
            "project_id": project_id,
            "measurement_row_id": measurement_row_id,
            "limit": limit,
            "offset": offset,
        },
    )
    return [dict(row) for row in result.mappings().all()]

