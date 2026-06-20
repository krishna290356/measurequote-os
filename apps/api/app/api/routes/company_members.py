from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import row_to_dict
from app.schemas.company_members import (
    CompanyMemberCreate,
    CompanyMemberRead,
    CompanyMemberUpdate,
)
from app.services.authorization import require_company_member

router = APIRouter(prefix="/companies/{company_id}/members", tags=["company_members"])

WritableMemberRoles = ("owner", "admin")


@router.get("", response_model=list[CompanyMemberRead])
async def list_company_members(
    company_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict]:
    await require_company_member(session, company_id, current_user.id)
    result = await session.execute(
        text(
            """
            select *
            from company_members
            where company_id = :company_id
            order by created_at desc
            limit :limit offset :offset
            """
        ),
        {"company_id": company_id, "limit": limit, "offset": offset},
    )
    return [dict(row) for row in result.mappings().all()]


@router.post("", response_model=CompanyMemberRead, status_code=status.HTTP_201_CREATED)
async def create_company_member(
    company_id: UUID,
    payload: CompanyMemberCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableMemberRoles)
    result = await session.execute(
        text(
            """
            insert into company_members (company_id, user_id, role)
            values (:company_id, :user_id, :role)
            returning *
            """
        ),
        {"company_id": company_id, **payload.model_dump(mode="json")},
    )
    await session.commit()
    return row_to_dict(result.mappings().one())


@router.get("/{member_id}", response_model=CompanyMemberRead)
async def get_company_member(
    company_id: UUID,
    member_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id)
    result = await session.execute(
        text(
            """
            select *
            from company_members
            where id = :member_id
              and company_id = :company_id
            """
        ),
        {"member_id": member_id, "company_id": company_id},
    )
    member = row_to_dict(result.mappings().one_or_none())
    if member is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Company member was not found."},
        )
    return member


@router.patch("/{member_id}", response_model=CompanyMemberRead)
async def update_company_member(
    company_id: UUID,
    member_id: UUID,
    payload: CompanyMemberUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableMemberRoles)
    result = await session.execute(
        text(
            """
            update company_members
            set role = :role
            where id = :member_id
              and company_id = :company_id
            returning *
            """
        ),
        {"member_id": member_id, "company_id": company_id, **payload.model_dump(mode="json")},
    )
    await session.commit()
    member = row_to_dict(result.mappings().one_or_none())
    if member is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Company member was not found."},
        )
    return member


@router.delete("/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_company_member(
    company_id: UUID,
    member_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableMemberRoles)
    result = await session.execute(
        text(
            """
            delete from company_members
            where id = :member_id
              and company_id = :company_id
            returning id
            """
        ),
        {"member_id": member_id, "company_id": company_id},
    )
    await session.commit()
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Company member was not found."},
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)

