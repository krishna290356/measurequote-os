from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import build_update_statement, row_to_dict
from app.schemas.project_documents import (
    ProjectDocumentCreate,
    ProjectDocumentRead,
    ProjectDocumentUpdate,
)
from app.services.authorization import require_company_member, require_project_in_company

router = APIRouter(prefix="/companies/{company_id}/projects/{project_id}/documents", tags=["project documents"])

WritableCompanyRoles = ("owner", "admin", "estimator")


async def _get_document(
    session: AsyncSession,
    company_id: UUID,
    project_id: UUID,
    document_id: UUID,
) -> dict:
    result = await session.execute(
        text(
            """
            select *
            from project_documents
            where id = :document_id
              and company_id = :company_id
              and project_id = :project_id
            """
        ),
        {"document_id": document_id, "company_id": company_id, "project_id": project_id},
    )
    document = row_to_dict(result.mappings().one_or_none())
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Project document was not found."},
        )
    return document


def _validate_storage_path(company_id: UUID, project_id: UUID, storage_path: str) -> None:
    expected_prefix = f"{company_id}/{project_id}/"
    if not storage_path.startswith(expected_prefix):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "invalid_storage_path",
                "message": "Document storage path must be scoped to the company and project.",
            },
        )


@router.get("", response_model=list[ProjectDocumentRead])
async def list_project_documents(
    company_id: UUID,
    project_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    document_type: str | None = None,
    search: str | None = None,
    sort: str = "newest",
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict]:
    await require_company_member(session, company_id, current_user.id)
    await require_project_in_company(session, company_id, project_id)

    sort_clause = "created_at asc" if sort == "oldest" else "created_at desc"
    type_filter = "and document_type = :document_type" if document_type else ""
    search_filter = """
      and (
        document_name ilike :search
        or document_type ilike :search
        or coalesce(notes, '') ilike :search
      )
    """ if search else ""

    result = await session.execute(
        text(
            f"""
            select *
            from project_documents
            where company_id = :company_id
              and project_id = :project_id
              {type_filter}
              {search_filter}
            order by {sort_clause}
            limit :limit offset :offset
            """
        ),
        {
            "company_id": company_id,
            "project_id": project_id,
            "document_type": document_type,
            "search": f"%{search}%" if search else None,
            "limit": limit,
            "offset": offset,
        },
    )
    return [dict(row) for row in result.mappings().all()]


@router.post("", response_model=ProjectDocumentRead, status_code=status.HTTP_201_CREATED)
async def create_project_document(
    company_id: UUID,
    project_id: UUID,
    payload: ProjectDocumentCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_project_in_company(session, company_id, project_id)
    data = payload.model_dump(mode="json")
    _validate_storage_path(company_id, project_id, data["storage_path"])

    result = await session.execute(
        text(
            """
            insert into project_documents (
              company_id, project_id, uploaded_by, document_name, document_type,
              storage_path, file_size, mime_type, notes
            )
            values (
              :company_id, :project_id, :uploaded_by, :document_name, :document_type,
              :storage_path, :file_size, :mime_type, :notes
            )
            returning *
            """
        ),
        {
            "company_id": company_id,
            "project_id": project_id,
            "uploaded_by": current_user.id,
            **data,
        },
    )
    await session.commit()
    return row_to_dict(result.mappings().one())


@router.get("/{document_id}", response_model=ProjectDocumentRead)
async def get_project_document(
    company_id: UUID,
    project_id: UUID,
    document_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id)
    await require_project_in_company(session, company_id, project_id)
    return await _get_document(session, company_id, project_id, document_id)


@router.patch("/{document_id}", response_model=ProjectDocumentRead)
async def update_project_document(
    company_id: UUID,
    project_id: UUID,
    document_id: UUID,
    payload: ProjectDocumentUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_project_in_company(session, company_id, project_id)
    await _get_document(session, company_id, project_id, document_id)
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        return await _get_document(session, company_id, project_id, document_id)

    result = await session.execute(
        text(
            build_update_statement(
                "project_documents",
                list(data.keys()),
                "id = :document_id and company_id = :company_id and project_id = :project_id",
            )
        ),
        {**data, "document_id": document_id, "company_id": company_id, "project_id": project_id},
    )
    await session.commit()
    return row_to_dict(result.mappings().one())


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project_document(
    company_id: UUID,
    project_id: UUID,
    document_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_project_in_company(session, company_id, project_id)
    await _get_document(session, company_id, project_id, document_id)
    await session.execute(
        text(
            """
            delete from project_documents
            where id = :document_id
              and company_id = :company_id
              and project_id = :project_id
            """
        ),
        {"document_id": document_id, "company_id": company_id, "project_id": project_id},
    )
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
