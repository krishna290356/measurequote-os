from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import build_update_statement, row_to_dict
from app.schemas.rooms import RoomCreate, RoomRead, RoomUpdate
from app.services.authorization import (
    require_company_member,
    require_project_in_company,
    require_room_in_project,
)

router = APIRouter(prefix="/companies/{company_id}/projects/{project_id}/rooms", tags=["rooms"])

WritableCompanyRoles = ("owner", "admin", "estimator")


@router.get("", response_model=list[RoomRead])
async def list_rooms(
    company_id: UUID,
    project_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict]:
    await require_company_member(session, company_id, current_user.id)
    await require_project_in_company(session, company_id, project_id)
    result = await session.execute(
        text(
            """
            select *
            from rooms
            where company_id = :company_id
              and project_id = :project_id
            order by sort_order asc, created_at asc
            limit :limit offset :offset
            """
        ),
        {"company_id": company_id, "project_id": project_id, "limit": limit, "offset": offset},
    )
    return [dict(row) for row in result.mappings().all()]


@router.post("", response_model=RoomRead, status_code=status.HTTP_201_CREATED)
async def create_room(
    company_id: UUID,
    project_id: UUID,
    payload: RoomCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_project_in_company(session, company_id, project_id)
    result = await session.execute(
        text(
            """
            insert into rooms (company_id, project_id, name, level, sort_order, notes)
            values (:company_id, :project_id, :name, :level, :sort_order, :notes)
            returning *
            """
        ),
        {"company_id": company_id, "project_id": project_id, **payload.model_dump(mode="json")},
    )
    await session.commit()
    return row_to_dict(result.mappings().one())


@router.get("/{room_id}", response_model=RoomRead)
async def get_room(
    company_id: UUID,
    project_id: UUID,
    room_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id)
    result = await session.execute(
        text(
            """
            select *
            from rooms
            where id = :room_id
              and project_id = :project_id
              and company_id = :company_id
            """
        ),
        {"room_id": room_id, "project_id": project_id, "company_id": company_id},
    )
    room = row_to_dict(result.mappings().one_or_none())
    if room is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Room was not found."},
        )
    return room


@router.patch("/{room_id}", response_model=RoomRead)
async def update_room(
    company_id: UUID,
    project_id: UUID,
    room_id: UUID,
    payload: RoomUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_room_in_project(session, company_id, project_id, room_id)
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        return await get_room(company_id, project_id, room_id, session, current_user)

    result = await session.execute(
        text(
            build_update_statement(
                "rooms",
                list(data.keys()),
                "id = :room_id and project_id = :project_id and company_id = :company_id",
            )
        ),
        {**data, "room_id": room_id, "project_id": project_id, "company_id": company_id},
    )
    await session.commit()
    room = row_to_dict(result.mappings().one_or_none())
    if room is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Room was not found."},
        )
    return room


@router.delete("/{room_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_room(
    company_id: UUID,
    project_id: UUID,
    room_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_room_in_project(session, company_id, project_id, room_id)
    measurement_result = await session.execute(
        text("select 1 from measurement_rows where room_id = :room_id limit 1"),
        {"room_id": room_id},
    )
    if measurement_result.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "room_has_measurements",
                "message": "Room cannot be deleted while measurement rows exist.",
            },
        )

    await session.execute(
        text(
            """
            delete from rooms
            where id = :room_id
              and project_id = :project_id
              and company_id = :company_id
            """
        ),
        {"room_id": room_id, "project_id": project_id, "company_id": company_id},
    )
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

