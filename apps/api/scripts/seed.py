import asyncio
import os
from pathlib import Path

import asyncpg


API_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[3]


def load_env_file(path: Path) -> None:
    if not path.exists():
        return

    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def get_database_url() -> str:
    load_env_file(REPO_ROOT / ".env")
    load_env_file(API_DIR / ".env")

    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL is required to run the development seed script.")

    return database_url.replace("postgresql+asyncpg://", "postgresql://", 1)


async def seed() -> None:
    connection = await asyncpg.connect(get_database_url())
    try:
        async with connection.transaction():
            company = await connection.fetchrow(
                """
                insert into companies (name, default_unit_system, currency_code)
                values ($1, 'metric', 'INR')
                returning id
                """,
                "First Concept Interiors",
            )

            client = await connection.fetchrow(
                """
                insert into clients (company_id, name)
                values ($1, $2)
                returning id
                """,
                company["id"],
                "John Doe",
            )

            project = await connection.fetchrow(
                """
                insert into projects (company_id, client_id, name, status)
                values ($1, $2, $3, 'draft')
                returning id
                """,
                company["id"],
                client["id"],
                "2BHK Apartment",
            )

            rooms = []
            for sort_order, room_name in enumerate(
                ["Living Room", "Kitchen", "Master Bedroom"],
                start=1,
            ):
                room = await connection.fetchrow(
                    """
                    insert into rooms (company_id, project_id, name, sort_order)
                    values ($1, $2, $3, $4)
                    returning id, name
                    """,
                    company["id"],
                    project["id"],
                    room_name,
                    sort_order,
                )
                rooms.append(room)

        print("Development seed data created:")
        print(f"company_id: {company['id']}")
        print(f"client_id: {client['id']}")
        print(f"project_id: {project['id']}")
        for room in rooms:
            key = room["name"].lower().replace(" ", "_")
            print(f"{key}_room_id: {room['id']}")
    finally:
        await connection.close()


if __name__ == "__main__":
    asyncio.run(seed())
