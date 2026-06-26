# MeasureQuote OS

Interior measurement to BOQ to quotation to PDF SaaS.

## Status

This repository currently contains Phase 1 planning docs, the Supabase schema draft, a FastAPI backend foundation, the measurement engine, BOQ generation, quotation generation, quotation PDF generation, the frontend foundation, frontend master data API wiring, frontend measurement API wiring, frontend BOQ API wiring, frontend quotation/PDF API wiring, and Supabase Auth onboarding foundation. Variation endpoints are intentionally not implemented yet.

## Repository Structure

```text
measurequote-os/
  apps/
    api/          FastAPI backend
    web/          Next.js frontend
  supabase/
    migrations/   PostgreSQL schema migrations
  PROJECT_CONTEXT.md
  PRODUCT_REQUIREMENTS.md
  DATABASE_SCHEMA.md
  API_SPEC.md
  DECISIONS.md
  DEVELOPMENT_LOG.md
```

## Prerequisites

- Node.js 20+
- Python 3.12+
- Supabase CLI
- PostgreSQL access through Supabase

## Environment Setup

1. Copy `.env.example` to `.env`.
2. Create a Supabase project.
3. Fill in Supabase URL, anon key, service role key, JWT secret, and database URL.
4. Review `supabase/migrations/0001_initial_schema.sql` before applying it.

## Frontend Setup

The frontend will live in `apps/web`.

```powershell
cd apps/web
npm install
npm run dev
```

The frontend runs at `http://localhost:3000` and uses:

```powershell
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Create Supabase Storage buckets:

- `company-assets`: public bucket for company logo uploads.
- `project-documents`: private bucket for project files, using object paths in the format `company-id/project-id/filename`.

Do not expose the Supabase service role key in frontend environment variables.

Current frontend scope:

- Supabase Auth login, signup, logout, session loading, and company onboarding
- SaaS app shell with sidebar, topbar, and main content area
- Dashboard, Clients, Projects, Measurements, BOQ, Quotations, and Settings pages
- Tailwind CSS and shadcn-style UI primitives
- Company selector and live API wiring for companies, clients, projects, and rooms
- Live API wiring for measurement rows, deductions, calculated quantities, and history
- Live API wiring for BOQ generation, BOQ item editing, and BOQ totals
- Live API wiring for quotation generation, quotation header updates, quotation lines, and PDF actions
- Company logo upload to Supabase Storage with PDF logo rendering
- Project Workspace document center with private Supabase Storage uploads, previews, downloads, and deletes
- Demo data remains on dashboard until later phases

## Backend Setup Plan

The backend will live in `apps/api`.

Planned local setup:

```powershell
cd apps/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
uvicorn app.main:app --reload
```

Minimum backend environment for Supabase Auth-backed local development:

```powershell
$env:DATABASE_URL="postgresql://postgres:<password>@<host>:5432/postgres"
$env:AUTH_REQUIRE_VERIFIED_JWT="true"
$env:SUPABASE_JWT_SECRET="<supabase-jwt-secret>"
uvicorn app.main:app --reload
```

Optional dev-only auth fallback, disabled by default and only active when explicitly enabled:

```powershell
$env:DEV_AUTH_ENABLED="true"
$env:DEV_AUTH_USER_ID="00000000-0000-0000-0000-000000000000"
$env:DEV_AUTH_EMAIL="dev@example.com"
```

The backend foundation now includes:

- FastAPI app factory or `app.main`
- Supabase JWT verification for authenticated API requests
- Company membership authorization
- Health endpoint
- Foundation CRUD for companies, company members, clients, projects, and rooms
- Measurement rows and deductions
- BOQ generation and BOQ item CRUD
- Quotation generation and quotation line CRUD
- Local quotation PDF generation and download
- Project document metadata CRUD

Development seed data:

```powershell
cd apps/api
python scripts/seed.py
```

The seed command creates:

- Company: First Concept Interiors
- Client: John Doe
- Project: 2BHK Apartment
- Rooms: Living Room, Kitchen, Master Bedroom

It prints all generated UUIDs after inserting the records.

Still deferred:

- Variation services

## Database Setup Plan

After reviewing the schema draft:

```powershell
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

For local Supabase development:

```powershell
supabase init
supabase start
supabase db reset
```

## Phase 1 MVP

- Company setup
- Client management
- Project management
- Room-wise measurement rows
- Unit system per company
- Quantity / Nos multiplier
- Deductions
- Wastage
- BOQ generation
- Quotation generation
- PDF export
- Variation tracking

## Out of Scope

- WhatsApp integration
- AI estimation
- Inventory
- Worker attendance
- Marketplace
- Mobile app
- Accounting
