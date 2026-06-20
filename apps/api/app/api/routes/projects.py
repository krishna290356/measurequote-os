from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import build_update_statement, row_to_dict
from app.schemas.projects import ProjectCreate, ProjectRead, ProjectUpdate
from app.services.authorization import (
    require_client_in_company,
    require_company_member,
)

router = APIRouter(prefix="/companies/{company_id}/projects", tags=["projects"])

WritableCompanyRoles = ("owner", "admin", "estimator")


@router.get("", response_model=list[ProjectRead])
async def list_projects(
    company_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    include_archived: bool = False,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict]:
    await require_company_member(session, company_id, current_user.id)
    archived_filter = "" if include_archived else "and status != 'archived'"
    result = await session.execute(
        text(
            f"""
            select *
            from projects
            where company_id = :company_id
            {archived_filter}
            order by created_at desc
            limit :limit offset :offset
            """
        ),
        {"company_id": company_id, "limit": limit, "offset": offset},
    )
    return [dict(row) for row in result.mappings().all()]


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
async def create_project(
    company_id: UUID,
    payload: ProjectCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_client_in_company(session, company_id, payload.client_id)
    result = await session.execute(
        text(
            """
            insert into projects (
              company_id, client_id, name, project_type, site_address, status, notes
            )
            values (
              :company_id, :client_id, :name, :project_type, :site_address, :status, :notes
            )
            returning *
            """
        ),
        {"company_id": company_id, **payload.model_dump(mode="json")},
    )
    await session.commit()
    return row_to_dict(result.mappings().one())


@router.get("/{project_id}", response_model=ProjectRead)
async def get_project(
    company_id: UUID,
    project_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id)
    result = await session.execute(
        text("select * from projects where id = :project_id and company_id = :company_id"),
        {"project_id": project_id, "company_id": company_id},
    )
    project = row_to_dict(result.mappings().one_or_none())
    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Project was not found."},
        )
    return project


@router.patch("/{project_id}", response_model=ProjectRead)
async def update_project(
    company_id: UUID,
    project_id: UUID,
    payload: ProjectUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    data = payload.model_dump(mode="json", exclude_unset=True)
    if "client_id" in data:
        await require_client_in_company(session, company_id, data["client_id"])
    if not data:
        return await get_project(company_id, project_id, session, current_user)

    result = await session.execute(
        text(
            build_update_statement(
                "projects",
                list(data.keys()),
                "id = :project_id and company_id = :company_id",
            )
        ),
        {**data, "project_id": project_id, "company_id": company_id},
    )
    await session.commit()
    project = row_to_dict(result.mappings().one_or_none())
    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Project was not found."},
        )
    return project


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    company_id: UUID,
    project_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    result = await session.execute(
        text(
            """
            update projects
            set status = 'archived', updated_at = now()
            where id = :project_id
              and company_id = :company_id
            returning id
            """
        ),
        {"project_id": project_id, "company_id": company_id},
    )
    await session.commit()
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Project was not found."},
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)

