from collections.abc import Iterable
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


async def require_company_member(
    session: AsyncSession,
    company_id: UUID,
    user_id: str,
    allowed_roles: Iterable[str] | None = None,
) -> str:
    result = await session.execute(
        text(
            """
            select role
            from company_members
            where company_id = :company_id
              and user_id = :user_id
            """
        ),
        {"company_id": company_id, "user_id": user_id},
    )
    row = result.mappings().one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "forbidden", "message": "User is not a member of this company."},
        )

    role = row["role"]
    if allowed_roles is not None and role not in set(allowed_roles):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "forbidden", "message": "User role cannot perform this action."},
        )
    return role


async def require_client_in_company(session: AsyncSession, company_id: UUID, client_id: UUID) -> None:
    result = await session.execute(
        text("select 1 from clients where id = :client_id and company_id = :company_id"),
        {"client_id": client_id, "company_id": company_id},
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Client was not found."},
        )


async def require_project_in_company(session: AsyncSession, company_id: UUID, project_id: UUID) -> None:
    result = await session.execute(
        text("select 1 from projects where id = :project_id and company_id = :company_id"),
        {"project_id": project_id, "company_id": company_id},
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Project was not found."},
        )


async def require_room_in_project(
    session: AsyncSession,
    company_id: UUID,
    project_id: UUID,
    room_id: UUID,
) -> None:
    result = await session.execute(
        text(
            """
            select 1
            from rooms
            where id = :room_id
              and project_id = :project_id
              and company_id = :company_id
            """
        ),
        {"room_id": room_id, "project_id": project_id, "company_id": company_id},
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Room was not found."},
        )

