# MeasureQuote OS API

FastAPI backend for MeasureQuote OS.

## Responsibilities

- Verify Supabase Auth JWTs.
- Enforce company membership authorization.
- Provide foundation CRUD for companies, company members, clients, projects, and rooms.
- Prepare later services for measurement calculations, BOQ totals, quotation totals, variation totals, and PDFs.
- Expose the API described in `../../API_SPEC.md`.

## Planned Stack

- FastAPI
- Pydantic
- Supabase/PostgreSQL
- ReportLab for PDF generation
- pytest for tests
- Ruff for linting and formatting

## Local Setup

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
uvicorn app.main:app --reload
```

Run from `apps/api` so Pydantic can load `../../.env` only if your shell exports those variables first, or place a local `.env` in `apps/api` during development.

Minimum local environment with real Supabase JWT verification:

```powershell
$env:DATABASE_URL="postgresql://postgres:<password>@<host>:5432/postgres"
$env:AUTH_REQUIRE_VERIFIED_JWT="true"
$env:SUPABASE_JWT_SECRET="<jwt-secret>"
uvicorn app.main:app --reload
```

For local-only development without a browser Supabase session, explicitly enable the dev fallback:

```powershell
$env:DEV_AUTH_ENABLED="true"
$env:DEV_AUTH_USER_ID="00000000-0000-0000-0000-000000000000"
$env:DEV_AUTH_EMAIL="dev@example.com"
```

## Implemented Foundation Endpoints

- `GET /health`
- `/api/v1/companies`
- `/api/v1/companies/{company_id}/members`
- `/api/v1/companies/{company_id}/clients`
- `/api/v1/companies/{company_id}/projects`
- `/api/v1/companies/{company_id}/projects/{project_id}/rooms`
- `/api/v1/companies/{company_id}/projects/{project_id}/documents`
- `/api/v1/companies/{company_id}/projects/{project_id}/measurements`
- `/api/v1/companies/{company_id}/projects/{project_id}/deductions/{deduction_id}`

Variation endpoints are intentionally deferred.

## Development Seed Data

Run from `apps/api` after setting `DATABASE_URL`:

```powershell
python scripts/seed.py
```

The seed script creates:

- Company: First Concept Interiors
- Client: John Doe
- Project: 2BHK Apartment
- Rooms: Living Room, Kitchen, Master Bedroom

It prints the generated UUIDs for the company, client, project, and rooms.
