from collections.abc import Mapping, Sequence
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


def row_to_dict(row: Mapping[str, Any] | None) -> dict[str, Any] | None:
    return dict(row) if row is not None else None


def build_update_statement(
    table_name: str,
    fields: Sequence[str],
    where_clause: str,
    returning: str = "*",
) -> str:
    assignments = ", ".join(f"{field} = :{field}" for field in fields)
    return f"update {table_name} set {assignments}, updated_at = now() where {where_clause} returning {returning}"


async def fetch_one_or_404(
    session: AsyncSession,
    statement: str,
    params: dict[str, Any],
) -> dict[str, Any] | None:
    result = await session.execute(text(statement), params)
    return row_to_dict(result.mappings().one_or_none())

