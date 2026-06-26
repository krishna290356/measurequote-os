# MeasureQuote OS - Decisions

## Accepted Decisions

### 001 - Monorepo Layout

Use a monorepo with separate frontend, backend, and Supabase folders.

- `apps/web`: Next.js frontend
- `apps/api`: FastAPI backend
- `supabase`: database migrations and local Supabase config

Reason: the product has tightly coupled frontend, API, and schema changes during MVP development.

### 002 - Supabase Auth as Identity Provider

Use Supabase Auth for sign-in and JWT issuance.

Reason: this keeps authentication aligned with the hosted PostgreSQL provider and reduces custom auth work in Phase 1.

### 003 - Backend Owns Calculations

FastAPI owns measurement calculations, BOQ generation, quotation totals, variation totals, and PDF generation.

Reason: calculations must be consistent regardless of frontend client behavior.

### 004 - Company-Scoped Tenancy

Every business table stores `company_id`.

Reason: authorization, filtering, export, and audit behavior are simpler and safer when tenancy is explicit.

### 005 - Backend-Generated PDFs

Generate PDFs in the backend, not the browser.

Reason: backend generation gives consistent output, reliable audit records, and easier future automation.

### 006 - ReportLab for MVP PDF Generation

Use ReportLab for the first backend PDF implementation unless template requirements become HTML-heavy.

Reason: it is Python-native, stable, and avoids browser rendering infrastructure during MVP.

### 007 - Measurement Rows Store Input and Output Units

Measurement rows and deductions store `input_unit`, `output_unit`, and `calculation_type`.

Reason: interior estimation needs mixed capture styles, such as dimensions in mm with output in sqft, running lengths in rft, and manual quantities in nos or pcs.

### 008 - Company Unit System Is a Default, Not a Lock

Keep `companies.default_unit_system`, but allow every measurement row and deduction to override units.

Reason: company settings should speed up entry without blocking real-world measurement exceptions across rooms, trades, and BOQ formats.

### 009 - Store PDF and Approval Audit Fields

Quotations store `pdf_url` and `pdf_generated_at`; variation orders store `approved_at`, `approved_by_name`, and `client_approval_note`.

Reason: generated PDFs and client-approved variations need lightweight audit metadata before backend workflow implementation begins.

### 010 - Async SQLAlchemy for Backend Foundation

Use async SQLAlchemy with asyncpg for FastAPI database access.

Reason: direct PostgreSQL access keeps the backend aligned with the Supabase schema while preserving explicit company-scoped authorization checks in route handlers.

### 011 - Private Supabase Storage for Project Documents

Store project document files in a private Supabase Storage bucket named `project-documents`, with metadata tracked in `project_documents`.

Reason: project files can include client plans, contracts, approvals, and site photos, so access should remain company-scoped while keeping file handling separate from BOQ, quotation, and PDF logic.

## Deferred Decisions

- Exact frontend route map
- shadcn/ui component inventory
- PDF visual template
- Rate library strategy
- Import/export formats
- Whether quotation totals store tax-inclusive or tax-exclusive rates

## Explicit Non-Goals

- WhatsApp integration
- AI estimation
- Inventory
- Worker attendance
- Marketplace
- Mobile app
- Accounting
