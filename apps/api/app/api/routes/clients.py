from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import build_update_statement, row_to_dict
from app.schemas.clients import ClientCreate, ClientRead, ClientUpdate
from app.services.authorization import require_company_member

router = APIRouter(prefix="/companies/{company_id}/clients", tags=["clients"])

WritableCompanyRoles = ("owner", "admin", "estimator")


@router.get("", response_model=list[ClientRead])
async def list_clients(
    company_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    include_archived: bool = False,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict]:
    await require_company_member(session, company_id, current_user.id)
    archived_filter = "" if include_archived else "and archived_at is null"
    result = await session.execute(
        text(
            f"""
            select *
            from clients
            where company_id = :company_id
            {archived_filter}
            order by created_at desc
            limit :limit offset :offset
            """
        ),
        {"company_id": company_id, "limit": limit, "offset": offset},
    )
    return [dict(row) for row in result.mappings().all()]


@router.post("", response_model=ClientRead, status_code=status.HTTP_201_CREATED)
async def create_client(
    company_id: UUID,
    payload: ClientCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    result = await session.execute(
        text(
            """
            insert into clients (company_id, name, email, phone, billing_address, notes)
            values (:company_id, :name, :email, :phone, :billing_address, :notes)
            returning *
            """
        ),
        {"company_id": company_id, **payload.model_dump(mode="json")},
    )
    await session.commit()
    return row_to_dict(result.mappings().one())


@router.get("/{client_id}", response_model=ClientRead)
async def get_client(
    company_id: UUID,
    client_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id)
    result = await session.execute(
        text("select * from clients where id = :client_id and company_id = :company_id"),
        {"client_id": client_id, "company_id": company_id},
    )
    client = row_to_dict(result.mappings().one_or_none())
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Client was not found."},
        )
    return client


@router.patch("/{client_id}", response_model=ClientRead)
async def update_client(
    company_id: UUID,
    client_id: UUID,
    payload: ClientUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        return await get_client(company_id, client_id, session, current_user)

    result = await session.execute(
        text(
            build_update_statement(
                "clients",
                list(data.keys()),
                "id = :client_id and company_id = :company_id",
            )
        ),
        {**data, "client_id": client_id, "company_id": company_id},
    )
    await session.commit()
    client = row_to_dict(result.mappings().one_or_none())
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Client was not found."},
        )
    return client


@router.post("/{client_id}/archive", response_model=ClientRead)
async def archive_client(
    company_id: UUID,
    client_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    result = await session.execute(
        text(
            """
            update clients
            set archived_at = now(), updated_at = now()
            where id = :client_id
              and company_id = :company_id
            returning *
            """
        ),
        {"client_id": client_id, "company_id": company_id},
    )
    await session.commit()
    client = row_to_dict(result.mappings().one_or_none())
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Client was not found."},
        )
    return client


@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_client(
    company_id: UUID,
    client_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await archive_client(company_id, client_id, session, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

