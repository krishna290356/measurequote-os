from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import FileResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthenticatedUser, get_current_user, get_db
from app.db.utils import build_update_statement, row_to_dict
from app.schemas.quotations import (
    QuotationGenerate,
    QuotationLineCreate,
    QuotationLineRead,
    QuotationLineUpdate,
    QuotationRead,
    QuotationUpdate,
    QuotationWithLines,
)
from app.services.authorization import require_company_member, require_project_in_company
from app.services.pdf_service import generate_quotation_pdf, pdf_path_from_url

router = APIRouter(prefix="/companies/{company_id}", tags=["quotations"])

WritableCompanyRoles = ("owner", "admin", "estimator")
AMOUNT_PLACES = Decimal("0.01")
HEADER_UPDATE_FIELDS = {"status", "discount_amount", "tax_percent", "terms", "notes"}
LINE_UPDATE_FIELDS = {"boq_item_id", "description", "unit", "quantity", "rate", "sort_order"}
MAX_QUOTATION_NUMBER_ATTEMPTS = 10000
MAX_QUOTATION_INSERT_RETRIES = 3


def calculate_amount(quantity: Decimal, rate: Decimal) -> Decimal:
    return (quantity * rate).quantize(AMOUNT_PLACES, rounding=ROUND_HALF_UP)


def calculate_tax_amount(
    subtotal: Decimal,
    discount_amount: Decimal,
    tax_percent: Decimal,
) -> Decimal:
    taxable_amount = max(subtotal - discount_amount, Decimal("0"))
    return ((taxable_amount * tax_percent) / Decimal("100")).quantize(
        AMOUNT_PLACES,
        rounding=ROUND_HALF_UP,
    )


def calculate_total(
    subtotal: Decimal,
    discount_amount: Decimal,
    tax_amount: Decimal,
) -> Decimal:
    return (subtotal - discount_amount + tax_amount).quantize(
        AMOUNT_PLACES,
        rounding=ROUND_HALF_UP,
    )


async def _get_quotation(
    session: AsyncSession,
    company_id: UUID,
    quotation_id: UUID,
) -> dict[str, Any]:
    result = await session.execute(
        text(
            """
            select *
            from quotations
            where id = :quotation_id
              and company_id = :company_id
            """
        ),
        {"quotation_id": quotation_id, "company_id": company_id},
    )
    quotation = row_to_dict(result.mappings().one_or_none())
    if quotation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Quotation was not found."},
        )
    return quotation


async def _get_project_quotation(
    session: AsyncSession,
    company_id: UUID,
    project_id: UUID,
    quotation_id: UUID,
) -> dict[str, Any]:
    quotation = await _get_quotation(session, company_id, quotation_id)
    if quotation["project_id"] != project_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Quotation was not found for this project."},
        )
    return quotation


async def _quotation_pdf_context(
    session: AsyncSession,
    company_id: UUID,
    project_id: UUID,
    quotation_id: UUID,
) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any] | None, dict[str, Any], list[dict[str, Any]]]:
    quotation = await _get_project_quotation(session, company_id, project_id, quotation_id)
    company_result = await session.execute(
        text(
            """
            select
              id,
              name,
              legal_name,
              email,
              phone,
              website,
              address,
              gst_number,
              logo_url,
              digital_seal_url,
              bank_account_holder,
              bank_name,
              bank_account_number,
              bank_ifsc,
              bank_branch,
              upi_id,
              upi_qr_url,
              default_terms,
              default_notes,
              default_unit_system,
              currency_code,
              created_at,
              updated_at
            from companies
            where id = :company_id
            """
        ),
        {"company_id": company_id},
    )
    company = row_to_dict(company_result.mappings().one_or_none())
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Company was not found."},
        )

    project_result = await session.execute(
        text(
            """
            select
              p.*,
              c.id as client_id,
              c.name as client_name,
              c.email as client_email,
              c.phone as client_phone,
              c.billing_address as client_billing_address,
              c.notes as client_notes
            from projects p
            left join clients c
              on c.id = p.client_id
             and c.company_id = p.company_id
            where p.id = :project_id
              and p.company_id = :company_id
            """
        ),
        {"project_id": project_id, "company_id": company_id},
    )
    project_row = row_to_dict(project_result.mappings().one_or_none())
    if project_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Project was not found."},
        )

    client = None
    if project_row.get("client_id") is not None:
        client = {
            "id": project_row["client_id"],
            "name": project_row["client_name"],
            "email": project_row["client_email"],
            "phone": project_row["client_phone"],
            "billing_address": project_row["client_billing_address"],
            "notes": project_row["client_notes"],
        }
    project = {
        key: value
        for key, value in project_row.items()
        if not key.startswith("client_")
    }
    lines = await _quotation_pdf_lines(session, company_id, quotation_id)
    return company, project, client, quotation, lines


async def _get_quotation_line(
    session: AsyncSession,
    company_id: UUID,
    quotation_line_id: UUID,
) -> dict[str, Any]:
    result = await session.execute(
        text(
            """
            select ql.*, q.project_id, q.status as quotation_status
            from quotation_lines ql
            inner join quotations q on q.id = ql.quotation_id
            where ql.id = :quotation_line_id
              and ql.company_id = :company_id
              and q.company_id = :company_id
            """
        ),
        {"quotation_line_id": quotation_line_id, "company_id": company_id},
    )
    line = row_to_dict(result.mappings().one_or_none())
    if line is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Quotation line was not found."},
        )
    return line


async def _next_quotation_number(session: AsyncSession, company_id: UUID, year: int) -> str:
    prefix = f"MQ-{year}-"
    await session.execute(
        text(
            """
            insert into quotation_number_sequences (company_id, year, next_sequence)
            select
              :company_id,
              :year,
              coalesce(max(substring(quotation_number from '^MQ-[0-9]{4}-([0-9]+)$')::integer), 0) + 1
            from quotations
            where company_id = :company_id
              and quotation_number ~ :quotation_number_pattern
            on conflict (company_id, year) do update
            set next_sequence = greatest(
                  quotation_number_sequences.next_sequence,
                  excluded.next_sequence
                ),
                updated_at = now()
            """
        ),
        {
            "company_id": company_id,
            "year": year,
            "quotation_number_pattern": f"^MQ-{year}-[0-9]+$",
        },
    )

    sequence_result = await session.execute(
        text(
            """
            select next_sequence
            from quotation_number_sequences
            where company_id = :company_id
              and year = :year
            for update
            """
        ),
        {"company_id": company_id, "year": year},
    )
    sequence = int(sequence_result.scalar_one())

    for _ in range(MAX_QUOTATION_NUMBER_ATTEMPTS):
        quotation_number = f"{prefix}{sequence:04d}"
        duplicate_result = await session.execute(
            text(
                """
                select 1
                from quotations
                where company_id = :company_id
                  and quotation_number = :quotation_number
                limit 1
                """
            ),
            {"company_id": company_id, "quotation_number": quotation_number},
        )
        if duplicate_result.scalar_one_or_none() is None:
            await session.execute(
                text(
                    """
                    update quotation_number_sequences
                    set next_sequence = :next_sequence,
                        updated_at = now()
                    where company_id = :company_id
                      and year = :year
                    """
                ),
                {
                    "company_id": company_id,
                    "year": year,
                    "next_sequence": sequence + 1,
                },
            )
            return quotation_number
        sequence += 1

    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "code": "quotation_number_unavailable",
            "message": "Could not allocate a quotation number. Please try again.",
        },
    )


async def _next_quotation_version(
    session: AsyncSession,
    company_id: UUID,
    quotation_number: str,
) -> int:
    result = await session.execute(
        text(
            """
            select version
            from quotations
            where company_id = :company_id
              and quotation_number = :quotation_number
            order by version desc
            for update
            """
        ),
        {"company_id": company_id, "quotation_number": quotation_number},
    )
    versions = [int(row["version"]) for row in result.mappings().all()]
    return (max(versions) if versions else 0) + 1


async def _project_quotation_identity(
    session: AsyncSession,
    company_id: UUID,
    project_id: UUID,
) -> tuple[str, int]:
    await session.execute(
        text("select pg_advisory_xact_lock(hashtext(:company_id), hashtext(:project_id))"),
        {"company_id": str(company_id), "project_id": str(project_id)},
    )
    result = await session.execute(
        text(
            """
            select quotation_number
            from quotations
            where company_id = :company_id
              and project_id = :project_id
            order by created_at desc, version desc
            limit 1
            """
        ),
        {"company_id": company_id, "project_id": project_id},
    )
    existing_quotation_number = result.scalar_one_or_none()
    if existing_quotation_number:
        version = await _next_quotation_version(session, company_id, existing_quotation_number)
        return existing_quotation_number, version

    return await _next_quotation_number(session, company_id, datetime.now().year), 1


def _is_quotation_identity_duplicate(error: IntegrityError) -> bool:
    message = str(error.orig or error)
    return (
        "quotations_company_id_quotation_number_version_key" in message
        or (
            "quotation_number" in message
            and "version" in message
            and "duplicate key" in message.lower()
        )
    )


async def _recalculate_quotation_totals(
    session: AsyncSession,
    company_id: UUID,
    quotation_id: UUID,
) -> dict[str, Any]:
    quotation = await _get_quotation(session, company_id, quotation_id)
    result = await session.execute(
        text(
            """
            select coalesce(sum(amount), 0)
            from quotation_lines
            where company_id = :company_id
              and quotation_id = :quotation_id
            """
        ),
        {"company_id": company_id, "quotation_id": quotation_id},
    )
    subtotal = result.scalar_one()
    tax_amount = calculate_tax_amount(
        subtotal,
        quotation["discount_amount"],
        quotation["tax_percent"],
    )
    total = calculate_total(subtotal, quotation["discount_amount"], tax_amount)
    update_result = await session.execute(
        text(
            """
            update quotations
            set subtotal = :subtotal,
                tax_amount = :tax_amount,
                total = :total,
                updated_at = now()
            where id = :quotation_id
              and company_id = :company_id
            returning *
            """
        ),
        {
            "quotation_id": quotation_id,
            "company_id": company_id,
            "subtotal": subtotal,
            "tax_amount": tax_amount,
            "total": total,
        },
    )
    return row_to_dict(update_result.mappings().one())


async def _quotation_lines(
    session: AsyncSession,
    company_id: UUID,
    quotation_id: UUID,
) -> list[dict[str, Any]]:
    result = await session.execute(
        text(
            """
            select *
            from quotation_lines
            where company_id = :company_id
              and quotation_id = :quotation_id
            order by sort_order asc, created_at asc
            """
        ),
        {"company_id": company_id, "quotation_id": quotation_id},
    )
    return [dict(row) for row in result.mappings().all()]


async def _quotation_pdf_lines(
    session: AsyncSession,
    company_id: UUID,
    quotation_id: UUID,
) -> list[dict[str, Any]]:
    result = await session.execute(
        text(
            """
            select
              ql.*,
              r.id as room_id,
              r.name as room_name,
              coalesce(r.sort_order, 9999) as room_sort_order
            from quotation_lines ql
            left join boq_items bi
              on bi.id = ql.boq_item_id
             and bi.company_id = ql.company_id
            left join measurement_rows mr
              on mr.id = bi.source_measurement_row_id
             and mr.company_id = ql.company_id
            left join rooms r
              on r.id = mr.room_id
             and r.company_id = ql.company_id
            where ql.company_id = :company_id
              and ql.quotation_id = :quotation_id
            order by
              coalesce(r.sort_order, 9999) asc,
              r.created_at asc nulls last,
              ql.sort_order asc,
              ql.created_at asc
            """
        ),
        {"company_id": company_id, "quotation_id": quotation_id},
    )
    return [dict(row) for row in result.mappings().all()]


async def _require_boq_item_for_quotation(
    session: AsyncSession,
    *,
    company_id: UUID,
    project_id: UUID,
    boq_item_id: UUID | None,
) -> None:
    if boq_item_id is None:
        return
    result = await session.execute(
        text(
            """
            select 1
            from boq_items
            where id = :boq_item_id
              and company_id = :company_id
              and project_id = :project_id
            """
        ),
        {"boq_item_id": boq_item_id, "company_id": company_id, "project_id": project_id},
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "BOQ item was not found for this quotation project."},
        )


@router.post(
    "/projects/{project_id}/quotations/generate",
    response_model=QuotationWithLines,
    status_code=status.HTTP_201_CREATED,
)
async def generate_quotation(
    company_id: UUID,
    project_id: UUID,
    payload: QuotationGenerate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_project_in_company(session, company_id, project_id)

    payload_data = payload.model_dump(mode="python")
    for attempt in range(MAX_QUOTATION_INSERT_RETRIES):
        try:
            quotation_number, version = await _project_quotation_identity(session, company_id, project_id)
            quotation_result = await session.execute(
                text(
                    """
                    insert into quotations (
                      company_id, project_id, quotation_number, version, status,
                      subtotal, discount_amount, tax_percent, tax_amount, total, terms, notes
                    )
                    values (
                      :company_id, :project_id, :quotation_number, :version, 'draft',
                      0, :discount_amount, :tax_percent, 0, 0, :terms, :notes
                    )
                    returning *
                    """
                ),
                {
                    "company_id": company_id,
                    "project_id": project_id,
                    "quotation_number": quotation_number,
                    "version": version,
                    **payload_data,
                },
            )
            quotation = row_to_dict(quotation_result.mappings().one())

            await session.execute(
                text(
                    """
                    insert into quotation_lines (
                      company_id, quotation_id, boq_item_id, description, unit,
                      quantity, rate, amount, sort_order
                    )
                    select
                      company_id,
                      :quotation_id,
                      id,
                      description,
                      unit,
                      quantity,
                      rate,
                      amount,
                      sort_order
                    from boq_items
                    where company_id = :company_id
                      and project_id = :project_id
                    order by sort_order asc, created_at asc
                    """
                ),
                {"quotation_id": quotation["id"], "company_id": company_id, "project_id": project_id},
            )
            quotation = await _recalculate_quotation_totals(session, company_id, quotation["id"])
            lines = await _quotation_lines(session, company_id, quotation["id"])
            await session.commit()
            return {**quotation, "lines": lines}
        except IntegrityError as exc:
            await session.rollback()
            if not _is_quotation_identity_duplicate(exc) or attempt == MAX_QUOTATION_INSERT_RETRIES - 1:
                if _is_quotation_identity_duplicate(exc):
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail={
                            "code": "quotation_number_conflict",
                            "message": "Could not allocate a unique quotation number. Please try again.",
                        },
                    ) from exc
                raise

    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "code": "quotation_number_conflict",
            "message": "Could not allocate a unique quotation number. Please try again.",
        },
    )


@router.post(
    "/projects/{project_id}/quotations/{quotation_id}/pdf",
    response_model=QuotationRead,
)
async def generate_quotation_pdf_endpoint(
    company_id: UUID,
    project_id: UUID,
    quotation_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await require_project_in_company(session, company_id, project_id)
    company, project, client, quotation, lines = await _quotation_pdf_context(
        session,
        company_id,
        project_id,
        quotation_id,
    )
    _, pdf_url = generate_quotation_pdf(
        company=company,
        client=client,
        project=project,
        quotation=quotation,
        lines=lines,
    )
    result = await session.execute(
        text(
            """
            update quotations
            set pdf_url = :pdf_url,
                pdf_generated_at = now(),
                updated_at = now()
            where id = :quotation_id
              and company_id = :company_id
              and project_id = :project_id
            returning *
            """
        ),
        {
            "pdf_url": pdf_url,
            "quotation_id": quotation_id,
            "company_id": company_id,
            "project_id": project_id,
        },
    )
    updated = row_to_dict(result.mappings().one())
    await session.commit()
    return updated


@router.get("/projects/{project_id}/quotations/{quotation_id}/pdf")
async def download_quotation_pdf(
    company_id: UUID,
    project_id: UUID,
    quotation_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> FileResponse:
    await require_company_member(session, company_id, current_user.id)
    await require_project_in_company(session, company_id, project_id)
    quotation = await _get_project_quotation(session, company_id, project_id, quotation_id)
    if quotation.get("pdf_url") is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "pdf_not_found", "message": "Quotation PDF has not been generated."},
        )

    try:
        pdf_path = pdf_path_from_url(quotation["pdf_url"])
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "pdf_not_found", "message": "Quotation PDF path is invalid."},
        ) from exc

    if not pdf_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "pdf_not_found", "message": "Quotation PDF file was not found."},
        )

    pdf_filename = f"{quotation['quotation_number']}.pdf"
    return FileResponse(
        path=pdf_path,
        media_type="application/pdf",
        filename=pdf_filename,
        headers={"Content-Disposition": f'inline; filename="{pdf_filename}"'},
    )


@router.get("/projects/{project_id}/quotations", response_model=list[QuotationRead])
async def list_project_quotations(
    company_id: UUID,
    project_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict[str, Any]]:
    await require_company_member(session, company_id, current_user.id)
    await require_project_in_company(session, company_id, project_id)
    result = await session.execute(
        text(
            """
            select *
            from quotations
            where company_id = :company_id
              and project_id = :project_id
            order by created_at desc, version desc
            limit :limit offset :offset
            """
        ),
        {"company_id": company_id, "project_id": project_id, "limit": limit, "offset": offset},
    )
    return [dict(row) for row in result.mappings().all()]


@router.get("/quotations/{quotation_id}", response_model=QuotationWithLines)
async def get_quotation(
    company_id: UUID,
    quotation_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id)
    quotation = await _get_quotation(session, company_id, quotation_id)
    lines = await _quotation_lines(session, company_id, quotation_id)
    return {**quotation, "lines": lines}


@router.patch("/quotations/{quotation_id}", response_model=QuotationRead)
async def update_quotation(
    company_id: UUID,
    quotation_id: UUID,
    payload: QuotationUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    await _get_quotation(session, company_id, quotation_id)
    updates = payload.model_dump(mode="python", exclude_unset=True)
    if not updates:
        return await _get_quotation(session, company_id, quotation_id)

    data = {key: value for key, value in updates.items() if key in HEADER_UPDATE_FIELDS}
    result = await session.execute(
        text(
            build_update_statement(
                "quotations",
                list(data.keys()),
                "id = :quotation_id and company_id = :company_id",
            )
        ),
        {**data, "quotation_id": quotation_id, "company_id": company_id},
    )
    updated = row_to_dict(result.mappings().one())
    if "discount_amount" in data or "tax_percent" in data:
        updated = await _recalculate_quotation_totals(session, company_id, quotation_id)
    await session.commit()
    return updated


@router.delete("/quotations/{quotation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_quotation(
    company_id: UUID,
    quotation_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    quotation = await _get_quotation(session, company_id, quotation_id)
    if quotation["status"] != "draft":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "quotation_not_draft", "message": "Only draft quotations can be deleted."},
        )
    await session.execute(
        text(
            """
            delete from quotations
            where id = :quotation_id
              and company_id = :company_id
            """
        ),
        {"quotation_id": quotation_id, "company_id": company_id},
    )
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/quotations/{quotation_id}/lines",
    response_model=QuotationLineRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_quotation_line(
    company_id: UUID,
    quotation_id: UUID,
    payload: QuotationLineCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    quotation = await _get_quotation(session, company_id, quotation_id)
    data = payload.model_dump(mode="python")
    await _require_boq_item_for_quotation(
        session,
        company_id=company_id,
        project_id=quotation["project_id"],
        boq_item_id=data.get("boq_item_id"),
    )
    amount = calculate_amount(data["quantity"], data["rate"])
    result = await session.execute(
        text(
            """
            insert into quotation_lines (
              company_id, quotation_id, boq_item_id, description, unit,
              quantity, rate, amount, sort_order
            )
            values (
              :company_id, :quotation_id, :boq_item_id, :description, :unit,
              :quantity, :rate, :amount, :sort_order
            )
            returning *
            """
        ),
        {"company_id": company_id, "quotation_id": quotation_id, **data, "amount": amount},
    )
    line = row_to_dict(result.mappings().one())
    await _recalculate_quotation_totals(session, company_id, quotation_id)
    await session.commit()
    return line


@router.get("/quotations/{quotation_id}/lines", response_model=list[QuotationLineRead])
async def list_quotation_lines(
    company_id: UUID,
    quotation_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> list[dict[str, Any]]:
    await require_company_member(session, company_id, current_user.id)
    await _get_quotation(session, company_id, quotation_id)
    return await _quotation_lines(session, company_id, quotation_id)


@router.get("/quotation-lines/{quotation_line_id}", response_model=QuotationLineRead)
async def get_quotation_line(
    company_id: UUID,
    quotation_line_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id)
    line = await _get_quotation_line(session, company_id, quotation_line_id)
    return {
        key: value
        for key, value in line.items()
        if key not in {"project_id", "quotation_status"}
    }


@router.patch("/quotation-lines/{quotation_line_id}", response_model=QuotationLineRead)
async def update_quotation_line(
    company_id: UUID,
    quotation_line_id: UUID,
    payload: QuotationLineUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict[str, Any]:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    old_line = await _get_quotation_line(session, company_id, quotation_line_id)
    updates = payload.model_dump(mode="python", exclude_unset=True)
    if not updates:
        return {
            key: value
            for key, value in old_line.items()
            if key not in {"project_id", "quotation_status"}
        }

    merged = {**old_line, **updates}
    await _require_boq_item_for_quotation(
        session,
        company_id=company_id,
        project_id=old_line["project_id"],
        boq_item_id=merged.get("boq_item_id"),
    )
    data = {key: value for key, value in updates.items() if key in LINE_UPDATE_FIELDS}
    data["amount"] = calculate_amount(merged["quantity"], merged["rate"])
    result = await session.execute(
        text(
            build_update_statement(
                "quotation_lines",
                list(data.keys()),
                "id = :quotation_line_id and company_id = :company_id",
            )
        ),
        {**data, "quotation_line_id": quotation_line_id, "company_id": company_id},
    )
    line = row_to_dict(result.mappings().one())
    await _recalculate_quotation_totals(session, company_id, line["quotation_id"])
    await session.commit()
    return line


@router.delete("/quotation-lines/{quotation_line_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_quotation_line(
    company_id: UUID,
    quotation_line_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> Response:
    await require_company_member(session, company_id, current_user.id, WritableCompanyRoles)
    line = await _get_quotation_line(session, company_id, quotation_line_id)
    await session.execute(
        text(
            """
            delete from quotation_lines
            where id = :quotation_line_id
              and company_id = :company_id
            """
        ),
        {"quotation_line_id": quotation_line_id, "company_id": company_id},
    )
    await _recalculate_quotation_totals(session, company_id, line["quotation_id"])
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
