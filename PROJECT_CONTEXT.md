# MeasureQuote OS - Project Context

## Product Goal

MeasureQuote OS is a full-stack SaaS product for interior businesses that turns room-wise site measurements into BOQs, quotations, and backend-generated PDFs.

Core workflow:

1. Set up company profile and unit preferences.
2. Create clients and projects.
3. Capture room-wise measurement rows.
4. Apply quantity multipliers, deductions, and wastage.
5. Generate BOQ items from measurements.
6. Generate quotations from BOQ items.
7. Export quotations as PDF.
8. Track variations after the original quotation.

## Target Users

- Interior contractors
- Modular furniture vendors
- Design-build studios
- Site estimators
- Quantity surveyors working on interior fit-out projects

## Phase 1 MVP Scope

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

## Explicitly Out of Scope

- WhatsApp integration
- AI estimation
- Inventory
- Worker attendance
- Marketplace
- Mobile app
- Accounting

## Tech Stack

- Frontend: Next.js, Tailwind CSS, shadcn/ui
- Backend: FastAPI
- Database: PostgreSQL via Supabase
- Auth: Supabase Auth
- PDF generation: backend-generated PDF

## Architecture Direction

- Use a monorepo with `apps/web`, `apps/api`, and `supabase`.
- Let Supabase own authentication and PostgreSQL hosting.
- Let the FastAPI backend own BOQ, quotation, variation, and PDF generation logic.
- Keep frontend UI implementation deferred until the data model and API contract are stable.
- Keep Phase 1 focused on estimation and quotation workflows only.

