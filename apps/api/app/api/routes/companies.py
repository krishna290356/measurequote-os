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
CompanyReadColumns = """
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
"""
WritableCompanyFields = {
    "name",
    "legal_name",
    "email",
    "phone",
    "website",
    "address",
    "gst_number",
    "logo_url",
    "digital_seal_url",
    "bank_account_holder",
    "bank_name",
    "bank_account_number",
    "bank_ifsc",
    "bank_branch",
    "upi_id",
    "upi_qr_url",
    "default_terms",
    "default_notes",
    "default_unit_system",
    "currency_code",
}
LegacyCompanyFieldMap = {
    "tax_label": "gst_number",
    "seal_url": "digital_seal_url",
}


def _normalized_company_payload(
    payload: CompanyCreate | CompanyUpdate,
    *,
    exclude_unset: bool,
) -> dict:
    data = payload.model_dump(mode="json", exclude_unset=exclude_unset)
    for legacy_field, canonical_field in LegacyCompanyFieldMap.items():
        legacy_value = data.get(legacy_field)
        if legacy_value is not None and data.get(canonical_field) is None:
            data[canonical_field] = legacy_value
        data.pop(legacy_field, None)
    return {
        field: value
        for field, value in data.items()
        if field in WritableCompanyFields
    }


def _canonical_company_response(company: dict | None) -> dict | None:
    return company


@router.post("", response_model=CompanyRead, status_code=status.HTTP_201_CREATED)
async def create_company(
    payload: CompanyCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    data = _normalized_company_payload(payload, exclude_unset=False)
    async with session.begin():
        result = await session.execute(
            text(
                """
                insert into companies (
                  name, legal_name, email, phone, website, address, gst_number, logo_url, digital_seal_url,
                  bank_account_holder, bank_name, bank_account_number, bank_ifsc, bank_branch,
                  upi_id, upi_qr_url, default_terms, default_notes,
                  default_unit_system, currency_code
                )
                values (
                  :name, :legal_name, :email, :phone, :website, :address, :gst_number, :logo_url, :digital_seal_url,
                  :bank_account_holder, :bank_name, :bank_account_number, :bank_ifsc, :bank_branch,
                  :upi_id, :upi_qr_url, :default_terms, :default_notes,
                  :default_unit_system, :currency_code
                )
                returning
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
                """
            ),
            data,
        )
        company = _canonical_company_response(row_to_dict(result.mappings().one()))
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
            select
              c.id,
              c.name,
              c.legal_name,
              c.email,
              c.phone,
              c.website,
              c.address,
              c.gst_number,
              c.logo_url,
              c.digital_seal_url,
              c.bank_account_holder,
              c.bank_name,
              c.bank_account_number,
              c.bank_ifsc,
              c.bank_branch,
              c.upi_id,
              c.upi_qr_url,
              c.default_terms,
              c.default_notes,
              c.default_unit_system,
              c.currency_code,
              c.created_at,
              c.updated_at
            from companies c
            inner join company_members cm on cm.company_id = c.id
            where cm.user_id = :user_id
            order by c.created_at desc
            limit :limit offset :offset
            """
        ),
        {"user_id": current_user.id, "limit": limit, "offset": offset},
    )
    return [
        _canonical_company_response(dict(row))
        for row in result.mappings().all()
    ]


@router.get("/{company_id}", response_model=CompanyRead)
async def get_company(
    company_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> dict:
    await require_company_member(session, company_id, current_user.id)
    result = await session.execute(
        text(
            f"""
            select
              {CompanyReadColumns}
            from companies
            where id = :company_id
            """
        ),
        {"company_id": company_id},
    )
    company = _canonical_company_response(row_to_dict(result.mappings().one_or_none()))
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
    data = _normalized_company_payload(payload, exclude_unset=True)
    if not data:
        return await get_company(company_id, session, current_user)

    result = await session.execute(
        text(
            build_update_statement(
                "companies",
                list(data.keys()),
                "id = :company_id",
                returning=CompanyReadColumns,
            )
        ),
        {**data, "company_id": company_id},
    )
    await session.commit()
    company = _canonical_company_response(row_to_dict(result.mappings().one_or_none()))
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "Company was not found."},
        )
    return company
