from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import build_update_statement, row_to_dict
from app.schemas.companies import CompanyCreate, CompanyRead, CompanyUpdate
from app.services.authorization import require_company_member

router = APIRouter(prefix="/companies", tags=["companies"])

WritableCompanyRoles = ("owner", "admin")


@router.post("", response_model=CompanyRead, status_code=status.HTTP_201_CREATED)
async def create_company(
    payload: CompanyCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    data = payload.model_dump(mode="json")
    async with session.begin():
        result = await session.execute(
            text(
                """
                insert into companies (
                  name, legal_name, email, phone, address, tax_label, logo_url,
                  default_unit_system, currency_code
                )
                values (
                  :name, :legal_name, :email, :phone, :address, :tax_label, :logo_url,
                  :default_unit_system, :currency_code
                )
                returning *
                """
            ),
            data,
        )
        company = row_to_dict(result.mappings().one())
        await session.execute(
            text(
                """
                insert into company_members (company_id, user_id, role)
                values (:company_id, :user_id, 'owner')
                """
            ),
            {"company_id": company["id"], "user_id": current_user.id},
        )
    return company


@router.get("", response_model=list[CompanyRead])
async def list_companies(
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict]:
    result = await session.execute(
        text(
            """
            select c.*
            from companies c
            inner join company_members cm on cm.company_id = c.id
            where cm.user_id = :user_id
            order by c.created_at desc
            limit :limit offset :offset
            """
        ),
        {"user_id": current_user.id, "limit": limit, "offset": offset},
    )
    return [dict(row) for row in result.mappings().all()]


@router.get("/{company_id}", response_model=CompanyRead)
async def get_company(
    company_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id)
    result = await session.execute(
        text("select * from companies where id = :company_id"),
        {"company_id": company_id},
    )
    company = row_to_dict(result.mappings().one_or_none())
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Company was not found."},
        )
    return company


@router.patch("/{company_id}", response_model=CompanyRead)
async def update_company(
    company_id: UUID,
    payload: CompanyUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        return await get_company(company_id, session, current_user)

    result = await session.execute(
        text(
            build_update_statement(
                "companies",
                list(data.keys()),
                "id = :company_id",
            )
        ),
        {**data, "company_id": company_id},
    )
    await session.commit()
    company = row_to_dict(result.mappings().one_or_none())
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Company was not found."},
        )
    return company

