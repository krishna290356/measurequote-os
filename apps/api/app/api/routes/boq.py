from decimal import Decimal, ROUND_HALF_UP
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import build_update_statement, row_to_dict
from app.schemas.boq import BoqItemCreate, BoqItemRead, BoqItemUpdate
from app.services.authorization import require_company_member, require_project_in_company

router = APIRouter(prefix="/companies/{company_id}/projects/{project_id}/boq", tags=["boq"])

WritableCompanyRoles = ("owner", "admin", "estimator")
AMOUNT_PLACES = Decimal("0.01")
BOQ_UPDATE_FIELDS = {"description", "quantity", "unit", "rate", "sort_order"}


def calculate_amount(quantity: Decimal, rate: Decimal) -> Decimal:
    return (quantity * rate).quantize(AMOUNT_PLACES, rounding=ROUND_HALF_UP)


async def _get_boq_item(
    session: AsyncSession,
    company_id: UUID,
    project_id: UUID,
    boq_item_id: UUID,
) -> dict[str, Any]:
    result = await session.execute(
        text(
            """
            select *
            from boq_items
            where id = :boq_item_id
              and company_id = :company_id
              and project_id = :project_id
            """
        ),
        {"boq_item_id": boq_item_id, "company_id": company_id, "project_id": project_id},
    )
    item = row_to_dict(result.mappings().one_or_none())
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "BOQ item was not found."},
        )
    return item


@router.post("/generate", response_model=list[BoqItemRead], status_code=status.HTTP_201_CREATED)
async def generate_boq(
    company_id: UUID,
    project_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> list[dict[str, Any]]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_project_in_company(session, company_id, project_id)

    await session.execute(
        text(
            """
            delete from boq_items
            where company_id = :company_id
              and project_id = :project_id
              and source_measurement_row_id is not null
            """
        ),
        {"company_id": company_id, "project_id": project_id},
    )
    result = await session.execute(
        text(
            """
            insert into boq_items (
              company_id, project_id, source_measurement_row_id, description, unit,
              quantity, rate, amount, sort_order
            )
            select
              mr.company_id,
              mr.project_id,
              mr.id,
              mr.item_name,
              mr.output_unit,
              mr.final_quantity,
              0,
              0,
              row_number() over (
                order by coalesce(r.sort_order, 0), r.created_at, mr.created_at
              )::integer
            from measurement_rows mr
            left join rooms r on r.id = mr.room_id
            where mr.company_id = :company_id
              and mr.project_id = :project_id
            order by coalesce(r.sort_order, 0), r.created_at, mr.created_at
            returning *
            """
        ),
        {"company_id": company_id, "project_id": project_id},
    )
    await session.commit()
    return [dict(row) for row in result.mappings().all()]


@router.post("", response_model=BoqItemRead, status_code=status.HTTP_201_CREATED)
async def create_boq_item(
    company_id: UUID,
    project_id: UUID,
    payload: BoqItemCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_project_in_company(session, company_id, project_id)
    data = payload.model_dump(mode="python")
    amount = calculate_amount(data["quantity"], data["rate"])
    result = await session.execute(
        text(
            """
            insert into boq_items (
              company_id, project_id, description, unit, quantity, rate, amount, sort_order
            )
            values (
              :company_id, :project_id, :description, :unit, :quantity, :rate, :amount, :sort_order
            )
            returning *
            """
        ),
        {"company_id": company_id, "project_id": project_id, **data, "amount": amount},
    )
    await session.commit()
    return row_to_dict(result.mappings().one())


@router.get("", response_model=list[BoqItemRead])
async def list_boq_items(
    company_id: UUID,
    project_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict[str, Any]]:
    await require_company_member(session, company_id, current_user.id)
    await require_project_in_company(session, company_id, project_id)
    result = await session.execute(
        text(
            """
            select *
            from boq_items
            where company_id = :company_id
              and project_id = :project_id
            order by sort_order asc, created_at asc
            limit :limit offset :offset
            """
        ),
        {"company_id": company_id, "project_id": project_id, "limit": limit, "offset": offset},
    )
    return [dict(row) for row in result.mappings().all()]


@router.get("/{boq_item_id}", response_model=BoqItemRead)
async def get_boq_item(
    company_id: UUID,
    project_id: UUID,
    boq_item_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id)
    return await _get_boq_item(session, company_id, project_id, boq_item_id)


@router.patch("/{boq_item_id}", response_model=BoqItemRead)
async def update_boq_item(
    company_id: UUID,
    project_id: UUID,
    boq_item_id: UUID,
    payload: BoqItemUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    old_item = await _get_boq_item(session, company_id, project_id, boq_item_id)
    updates = payload.model_dump(mode="python", exclude_unset=True)
    if not updates:
        return old_item

    merged = {**old_item, **updates}
    data = {key: value for key, value in updates.items() if key in BOQ_UPDATE_FIELDS}
    data["amount"] = calculate_amount(merged["quantity"], merged["rate"])

    result = await session.execute(
        text(
            build_update_statement(
                "boq_items",
                list(data.keys()),
                "id = :boq_item_id and company_id = :company_id and project_id = :project_id",
            )
        ),
        {
            **data,
            "boq_item_id": boq_item_id,
            "company_id": company_id,
            "project_id": project_id,
        },
    )
    await session.commit()
    return row_to_dict(result.mappings().one())


@router.delete("/{boq_item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_boq_item(
    company_id: UUID,
    project_id: UUID,
    boq_item_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    result = await session.execute(
        text(
            """
            delete from boq_items
            where id = :boq_item_id
              and company_id = :company_id
              and project_id = :project_id
            returning id
            """
        ),
        {"boq_item_id": boq_item_id, "company_id": company_id, "project_id": project_id},
    )
    await session.commit()
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "BOQ item was not found."},
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)

