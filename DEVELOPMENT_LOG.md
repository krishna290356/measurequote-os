# MeasureQuote OS - Development Log

## 2026-06-20

### Sprint 4.2 Room and Measurement Templates

- Added frontend-only room and measurement template definitions in `apps/web/components/project-workspace/project-workspace-templates.ts`.
- Added Project Workspace Rooms tab `Add from Template` action.
- Added a premium template picker modal for selecting common room templates and optional measurement template rows.
- Added room templates for Living Room, Bedroom, Kitchen, Bathroom, Balcony, Foyer, Dining Area, Wardrobe Area, TV Unit Area, and False Ceiling Area.
- Added measurement row templates for Living Room, Bedroom, Kitchen, Bathroom, and Balcony.
- Template-created measurement rows use existing defaults: `input_unit=ft`, `output_unit=sqft`, `calculation_type=area_length_width`, empty dimensions, `quantity=1`, `nos=1`, `wastage_percent=0`, category from the template, and notes set to `Created from template`.
- Room template creation uses the existing room create API and auto-assigns `sort_order` as existing room count plus one.
- After creating a room from template, the modal keeps the created room selected and prompts users to create measurement template rows.
- Added Measurements tab `Add Template Rows` quick action for adding template rows to the currently selected room.
- Added per-row error handling so one rejected measurement template row does not crash the flow or prevent other selected rows from being attempted.
- Kept Project Workspace, existing tabs, manual room/measurement forms, BOQ, quotation, PDF, auth, backend APIs, database schema, and calculation logic unchanged.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.

### Sprint 4.1 Project Workspace Bundling Refactor

- Fixed the Project Workspace bundling risk by replacing `apps/web/app/projects/[projectId]/page.tsx` with a tiny Server Component that only renders `ProjectWorkspace`.
- Moved the main client workspace orchestrator into `apps/web/components/project-workspace/project-workspace.tsx`.
- Split shared workspace types into `project-workspace-types.ts`.
- Split shared payload builders, formatting helpers, tab config, and date helpers into `project-workspace-utils.ts`.
- Split workspace header, summary cards, tab navigation, overview, rooms, measurements, BOQ, quotations, timeline, modal forms, and activity feed into dedicated component files under `apps/web/components/project-workspace/`.
- Kept `"use client"` only on the main workspace orchestrator and modal file that use hooks/browser-side behavior.
- Verified the project workspace component tree does not import `page.tsx`.
- Verified no project workspace component imports server-only modules such as `next/headers`, `fs`, `path`, or server actions.
- Preserved all existing Project Workspace features, tabs, quick actions, modals, API calls, authenticated PDF actions, and UI style.
- Left backend APIs, database schema, auth logic, measurement calculations, BOQ calculations, quotation calculations, and PDF generation logic unchanged.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.

### Sprint 4.1 Professional Project Workspace

- Added the project workspace route at `/projects/[projectId]`.
- Added an `Open` action on the Projects page that navigates to the selected project workspace while keeping the existing project list and edit flow working.
- Built a premium project workspace header with project name, client name, status badge, site address, created/updated dates, and quick actions for rooms, measurements, BOQ, quotations, and PDFs.
- Added a horizontal workflow stepper for Measurements, BOQ, Quotation, PDF, and Approved/Completed progress using existing project-scoped data.
- Added summary cards for total rooms, measurement rows, BOQ value, quotation value, latest quotation number, and PDF status.
- Added workspace tabs for Overview, Rooms, Measurements, BOQ, Quotations, and Timeline.
- Added Overview content for project summary, client details, workflow progress, recent activity, recent quotation, and suggested next action.
- Added Rooms tab create, edit, and delete support using existing room APIs.
- Added Measurement tab room filtering, measurement create/edit/delete, deduction create/edit/delete, and calculated quantity display using existing measurement APIs.
- Added BOQ tab generation, BOQ item editing/deletion, and total BOQ amount display using existing BOQ APIs.
- Added Quotations tab generation, quotation list, detail line display, PDF generation, and authenticated PDF preview/download using existing quotation APIs.
- Added Timeline activity feed from available project, room, measurement, BOQ, quotation, and PDF timestamps with graceful empty-state fallback.
- Extended the frontend room API helper with update and delete methods matching existing backend endpoints.
- Kept backend APIs, database schema, auth logic, measurement calculations, BOQ calculations, quotation calculations, and PDF generation logic unchanged.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.

### Sprint 3 Authentication and Onboarding Foundation

- Added frontend Supabase Auth support for signup, login, logout, current session loading, and access token refresh using Supabase Auth REST endpoints.
- Added `/login`, `/signup`, and `/onboarding/company` frontend pages.
- Wrapped the frontend in an auth provider and made the company provider load companies only after a valid user session exists.
- Updated the app shell to protect application routes, redirect unauthenticated users to login, redirect users without companies to company onboarding, show the logged-in user email, and provide logout.
- Updated the frontend API client to attach the Supabase access token as `Authorization: Bearer <token>` on FastAPI requests.
- Updated company logo upload to use the current Supabase access token when available and continue using only the public anon key in browser configuration.
- Kept company creation using the existing FastAPI companies endpoint, which creates the matching `company_members` owner row for the authenticated user.
- Tightened backend auth so Supabase JWT verification is enabled by default and the `DEV_AUTH_USER_ID` fallback only works when `DEV_AUTH_ENABLED=true`.
- Kept all existing company membership authorization checks in place.
- Added authenticated PDF preview/download support from the frontend by fetching the PDF with the bearer token as a blob instead of parsing it as JSON.
- Updated `.env.example`, `README.md`, `apps/api/README.md`, and `apps/web/README.md` with Supabase Auth setup and dev fallback instructions.
- Left measurement, BOQ, quotation, PDF calculation logic, backend business endpoints, and variation scope unchanged.

## 2026-06-17

### Initialized

- Created initial project documentation.
- Defined Phase 1 MVP scope and exclusions.
- Drafted database schema for company, client, project, measurement, BOQ, quotation, PDF, and variation workflows.
- Drafted FastAPI endpoint contract.
- Created initial monorepo structure.

### Measurement Flexibility Update

- Expanded `measurement_unit` to support mm, cm, m, inch, ft, sqft, sqm, sqmm, rft, nos, and pcs.
- Added `measurement_calculation_type` with area_length_width, area_length_height, wall_area_length_width_height, running_length, manual_quantity, and volume_length_width_height.
- Replaced measurement row `unit` with `input_unit` and `output_unit`.
- Added `calculation_type` to measurement rows.
- Replaced measurement deduction `unit` with `input_unit` and `output_unit`.
- Added `calculation_type` to measurement deductions.
- Clarified that `companies.default_unit_system` remains the company default while each measurement row and deduction can override units.
- Updated `DATABASE_SCHEMA.md`, `API_SPEC.md`, `DECISIONS.md`, and `supabase/migrations/0001_initial_schema.sql` to match the flexible measurement model.
- Left UI and backend implementation untouched.

### Final Schema Refinements Before Backend

- Added `sqinch` to the `measurement_unit` enum.
- Added `pdf_url text` to `quotations`.
- Added `pdf_generated_at timestamptz` to `quotations`.
- Added `approved_at timestamptz` to `variation_orders`.
- Added `approved_by_name text` to `variation_orders`.
- Added `client_approval_note text` to `variation_orders`.
- Updated `DATABASE_SCHEMA.md`, `PRODUCT_REQUIREMENTS.md`, `API_SPEC.md`, `DECISIONS.md`, and `supabase/migrations/0001_initial_schema.sql` for these refinements.
- Left UI and backend endpoints unimplemented.

### FastAPI Backend Foundation

- Created the FastAPI application package under `apps/api/app`.
- Added app factory and router registration in `apps/api/app/main.py`.
- Added environment configuration in `apps/api/app/core/config.py`.
- Added Supabase auth context middleware in `apps/api/app/core/security.py`.
- Added async SQLAlchemy database session setup in `apps/api/app/db/session.py`.
- Added Supabase JWT auth placeholder dependency in `apps/api/app/api/deps.py`.
- Added company membership authorization helpers in `apps/api/app/services/authorization.py`.
- Added `GET /health`.
- Added company CRUD routes.
- Added company member CRUD routes.
- Added client CRUD/archive routes.
- Added project CRUD/archive routes.
- Added room CRUD routes with deletion blocked when measurement rows exist.
- Added Pydantic schemas for companies, company members, clients, projects, and rooms.
- Updated backend dependencies in `apps/api/pyproject.toml`.
- Updated backend local run instructions in `README.md` and `apps/api/README.md`.
- Updated `API_SPEC.md` to mark implemented foundation endpoints and deferred measurement, BOQ, quotation, PDF, and variation endpoints.
- Left UI, measurement calculations, BOQ, quotation, PDF, and variation endpoint implementation untouched.

### Measurement Engine

- Added `apps/api/app/services/unit_conversion.py` for linear, area, count, and cubic-basis unit handling.
- Added `apps/api/app/services/calculation_service.py` for measurement base quantity, deduction quantity, and final quantity calculations.
- Added Pydantic schemas for measurement rows, measurement deductions, and measurement history.
- Added CRUD APIs for `measurement_rows`.
- Added CRUD APIs for `measurement_deductions`.
- Added automatic recalculation of `base_quantity`, `deduction_quantity`, and `final_quantity`.
- Added validation for negative dimensions, negative wastage, negative multipliers, missing required dimensions, and invalid unit combinations.
- Added `measurement_history` to the Supabase migration.
- Added measurement history writes for row create, update, delete, deduction create, update, delete, and parent row recalculation after deduction changes.
- Updated `DATABASE_SCHEMA.md` and `API_SPEC.md` for the measurement engine.
- Left BOQ generation, quotation generation, PDF generation, variations, and frontend implementation untouched.

### Measurement Route Registration Verification

- Read backend route files and confirmed `apps/api/app/api/routes/measurements.py` exposes `router`.
- Confirmed `apps/api/app/api/router.py` imports `measurements` and includes `measurements.router` with `settings.api_v1_prefix`.
- Confirmed measurement route prefixes match `API_SPEC.md`.
- Started the FastAPI backend locally and verified `/docs` returns HTTP 200.
- Verified `/openapi.json` includes measurement rows, measurement deductions, and measurement history paths.
- Left BOQ generation, quotation generation, PDF generation, variations, frontend, and new features untouched.

### BOQ Engine

- Added Pydantic schemas for BOQ items.
- Added CRUD APIs for `boq_items`.
- Added `POST /api/v1/companies/{company_id}/projects/{project_id}/boq/generate`.
- BOQ generation reads project measurement rows and creates BOQ items using `final_quantity`, `item_name`, `output_unit`, and `source_measurement_row_id`.
- BOQ generation defaults generated `rate` and `amount` to 0.
- BOQ item updates support description, quantity, unit, rate, and sort order.
- BOQ item updates recalculate `amount = quantity * rate`.
- Registered the BOQ router in the main API router.
- Updated `API_SPEC.md` for implemented BOQ endpoints.
- Left quotation generation, PDF generation, variations, and frontend implementation untouched.

### Quotation Engine

- Added Pydantic schemas for quotations and quotation lines.
- Added CRUD APIs for `quotations`.
- Added CRUD APIs for `quotation_lines`.
- Added `POST /api/v1/companies/{company_id}/projects/{project_id}/quotations/generate`.
- Quotation generation reads project BOQ items and copies them into quotation lines.
- Quotation generation preserves `boq_item_id` and copies description, unit, quantity, rate, and amount.
- Quotation generation calculates subtotal, discount amount, tax amount, and total.
- Added quotation number format `MQ-{YEAR}-{SEQUENCE}`.
- Added project quotation versioning without overwriting old quotations.
- Added draft-only quotation deletion.
- Added quotation line amount recalculation and parent quotation total recalculation.
- Registered the quotation router in the main API router.
- Updated `API_SPEC.md` for implemented quotation endpoints.
- Left PDF generation, variations, and frontend implementation untouched.

### Quotation PDF Generator

- Added `apps/api/app/services/pdf_service.py` using ReportLab for quotation PDF generation.
- Added local development PDF output directory `apps/api/generated_pdfs/`.
- Added `POST /api/v1/companies/{company_id}/projects/{project_id}/quotations/{quotation_id}/pdf`.
- Added `GET /api/v1/companies/{company_id}/projects/{project_id}/quotations/{quotation_id}/pdf`.
- PDF generation now includes company details, quotation metadata, client/project details, line items, subtotal, discount, tax, grand total, terms, notes, and authorized signature section.
- PDF generation updates `quotations.pdf_url`.
- PDF generation updates `quotations.pdf_generated_at`.
- PDF download returns the generated local PDF file when present.
- Kept PDF endpoints company-scoped and authorization-protected.
- Updated `API_SPEC.md` for quotation PDF generation and download endpoints.
- Left frontend, Supabase Storage upload, variation PDF, and variation endpoints untouched.

## 2026-06-19

### Quotation PDF Download Response Fix

- Updated the quotation PDF download endpoint to return `FileResponse` with `media_type="application/pdf"`.
- Changed the download/view filename to use the quotation number format, for example `MQ-2026-0001.pdf`.
- Added explicit `Content-Disposition: inline; filename="{quotation_number}.pdf"` header.
- Left PDF generation logic and quotation calculations unchanged.

### Frontend Phase 1 Foundation

- Set up `apps/web` as a Next.js App Router project with TypeScript and Tailwind CSS.
- Added shadcn/ui configuration in `apps/web/components.json`.
- Added shadcn-style UI primitives for buttons, cards, badges, inputs, and tables.
- Added frontend environment config with `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000`.
- Added a reusable API client utility in `apps/web/lib/api.ts` with GET, POST, PATCH, and DELETE helpers.
- Added the primary SaaS layout with sidebar, topbar, and main content area.
- Added frontend pages for Dashboard, Clients, Projects, Measurements, BOQ, Quotations, and Settings.
- Added professional white/gray interior business software styling using placeholder/demo data only.
- Updated `apps/web/README.md` with local frontend setup and run commands.
- Left authentication, complex measurement forms, live API wiring, frontend-backend integration, and backend code unchanged.

### Frontend Phase 2 Master Data API Wiring

- Connected the frontend to the FastAPI backend through `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000`.
- Added typed master data API helpers for companies, clients, projects, and rooms.
- Added a company provider and company selector to scope frontend master data calls.
- Connected Settings to list, create, edit, and select companies.
- Connected Clients to list, create, edit, and archive clients.
- Connected Projects to list, create, and edit projects with status badges.
- Added a Rooms page to select a project, list its rooms, and create room records.
- Added reusable frontend components for data tables, empty states, loading states, error states, form modals, form fields, and status badges.
- Kept the clean white/gray professional SaaS UI style.
- Left Measurements UI, BOQ UI, Quotation UI, authentication, and backend code unchanged.

### Frontend Phase 3 Measurements UI

- Added typed frontend API helpers for measurement rows, measurement deductions, and measurement history.
- Rebuilt the Measurements page with real backend API integration.
- Added company-scoped project and room selectors for measurement workflows.
- Added measurement row listing by selected room.
- Added create, edit, and delete flows for measurement rows.
- Displayed calculated `base_quantity`, `deduction_quantity`, and `final_quantity`.
- Added deduction management for the selected measurement, including list, create, edit, and delete.
- Reloaded measurement rows, deductions, and history after deduction changes so backend recalculations are visible.
- Added a measurement history panel showing action, old values, new values, changed timestamp, and changed user.
- Added loading, error, and empty states throughout the measurements workflow.
- Kept the clean professional SaaS UI style.
- Left BOQ UI, Quotation UI, authentication, and backend code unchanged.

## 2026-06-20

### Frontend Phase 4 BOQ UI

- Added typed frontend API helpers for BOQ items.
- Replaced the BOQ placeholder page with real backend API integration.
- Added company-scoped project selection for BOQ workflows.
- Added BOQ item listing for the selected project.
- Added `Generate BOQ from Measurements` action using the backend generation endpoint.
- Refreshed the BOQ list after generation and showed success or no-measurement messages.
- Added editable BOQ item flow for description, quantity, unit, rate, and sort order.
- Displayed BOQ amount as `quantity x rate` in the edit form and refreshed backend-calculated amounts after save.
- Added BOQ item deletion.
- Added totals cards for BOQ line count, total quantity, and total amount.
- Added a `Generate Quotation` handoff button that routes to `/quotations` without implementing quotation UI.
- Kept the clean professional SaaS UI style.
- Left Quotation UI, PDF UI, authentication, and backend code unchanged.

### Frontend Navigation Runtime Fix

- Searched frontend navigation, click handlers, error handlers, thrown errors, and route handoffs for raw event/error handling risks.
- Confirmed `app/globals.css` remains imported in `apps/web/app/layout.tsx`.
- Replaced the BOQ `router.push("/quotations")` handoff with normal Next.js `Link` navigation.
- Hardened shared action components so `PageHeader`, `EmptyState`, and `ErrorState` catch async action failures instead of leaking unhandled promises.
- Added readable unknown-error conversion in the frontend API utility.
- Updated BOQ, Clients, and Measurements row action buttons so async handlers are explicitly fire-and-forget and do not return promises to React click handlers.
- Replaced the Quotations route with a stable placeholder page until the connected quotation UI is built.
- Left backend code unchanged.

### Frontend Phase 5 Quotation UI and PDF Actions

- Added typed frontend API helpers for quotations, quotation lines, quotation generation, quotation updates, and PDF actions.
- Replaced the Quotations placeholder page with real backend API integration.
- Added company-scoped project selection for quotation workflows.
- Added quotation generation from BOQ with `discount_amount`, `tax_percent`, `terms`, and `notes`.
- Added quotation list and selected quotation summary with number, version, status, subtotal, discount, tax, total, and creation timestamp.
- Added quotation detail panel showing copied quotation lines with description, quantity, unit, rate, and amount.
- Added quotation header update flow for status, discount amount, tax percent, terms, and notes.
- Added PDF generation action using the backend quotation PDF endpoint.
- Added PDF download/view action that opens the backend GET PDF endpoint in a new browser tab without fetching PDF as JSON.
- Added loading, success, and error states across the quotation workflow.
- Kept the clean professional SaaS UI style.
- Left backend code unchanged.

### Frontend Quotation Runtime Module Fix

- Inspected `apps/web/app/quotations/page.tsx` and its imported API, shared component, form modal, data table, empty state, error state, and loading state modules.
- Confirmed the Quotations page is a client component because it uses React hooks, browser storage, and `window.open`.
- Confirmed no server-only modules are imported into the Quotations client component.
- Confirmed quotation PDF download/view still opens the backend PDF URL in a new browser tab and does not fetch the PDF as JSON.
- Added explicit `"use client"` directives to shared components and UI primitives imported by the Quotations page so Next.js does not mix implicit server/client module boundaries.
- Verified `apps/web/app/layout.tsx` still imports `app/globals.css`.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.
- If the development server still shows `__webpack_modules__[moduleId] is not a function`, stop it, delete `apps/web/.next`, and restart `npm run dev` to clear stale webpack cache.
- Left backend code unchanged.

### Premium Quotation PDF Template

- Improved only the ReportLab quotation PDF template in `apps/api/app/services/pdf_service.py`.
- Added premium interior quotation styling with stronger typography hierarchy, a dark quotation badge, and a brand-colored accent line.
- Redesigned company header with prominent company name and contact details.
- Added side-by-side client and project detail cards.
- Redesigned the line item table with serial numbers, a dark header, alternating row backgrounds, improved spacing, and right-aligned quantities and money values.
- Added currency formatting with `₹` when a compatible font is available, with an `INR` fallback.
- Redesigned the totals card with highlighted grand total styling.
- Moved terms and notes into bordered light-background sections.
- Added a polished signature block and footer with thank-you text plus company contact details.
- Verified backend compilation with `python -m compileall app` using the bundled Python runtime.
- Generated a sample quotation PDF with mock data and verified page count plus key extracted content.
- Left APIs, database schema, quotation calculations, and PDF endpoint behavior unchanged.

### Company Branding Logo Upload

- Added frontend Supabase Storage upload support for company logos using the `company-assets` bucket.
- Added `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` frontend environment documentation.
- Updated Settings so users can upload a company logo image, preview it, and save the uploaded public URL to `companies.logo_url`.
- Added logo previews in the company list and selected company card.
- Updated quotation PDF generation to render `companies.logo_url` when available.
- Kept company name text rendering as the fallback when `logo_url` is missing or the logo cannot be loaded.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.
- Verified backend compilation with `python -m compileall app` using the bundled Python runtime.
- Generated a sample quotation PDF with a local logo image URL to verify ReportLab logo rendering.
- Left APIs, database schema, and quotation calculations unchanged.

### Quotation PDF Logo Rendering Fix

- Confirmed quotation PDF context loads company data with `companies.logo_url`.
- Updated `apps/api/app/services/pdf_service.py` to explicitly read `company["logo_url"]` when present.
- Changed PDF logo loading to download public image URLs, including Supabase Storage public URLs, to a temporary local file before passing the image to ReportLab.
- Preserved logo aspect ratio within the PDF header.
- Kept logo placement in the top-left company header above the company name.
- Added safe cleanup for temporary logo files after PDF generation.
- Kept fallback behavior so missing or failed logo loads render company name text only.
- Verified broken logo URLs do not break PDF generation.
- Verified sample PDF generation embeds a local PNG logo image.
- Verified backend compilation with `python -m compileall app` using the bundled Python runtime.
- Left APIs, database schema, and quotation calculations unchanged.

### Phase 2 Sprint 1 Quotation Management

- Replaced the Quotations page with a quotation management dashboard.
- Added company-scoped quotation fetching by loading projects and calling existing project quotation APIs.
- Hydrated quotation rows with client and project names for the management table.
- Added quotation table columns for quotation number, client, project, status, version, total, and date.
- Added quotation search, status filtering, local pagination, loading skeletons, empty states, and error states.
- Added row actions for view, edit, generate PDF, preview PDF, download PDF, duplicate, and delete.
- Added quotation header editing from the management table.
- Added quotation duplication using the existing quotation generation endpoint for the same project.
- Added `apps/web/app/quotations/[quotationId]/page.tsx` for quotation details.
- Added detail view sections for client, project, line items, totals, terms, and notes.
- Added detail view buttons for update, generate PDF, preview, and download.
- Reused existing frontend API service helpers and added only a draft delete helper for the existing backend delete endpoint.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.
- Left backend APIs, database schema, and quotation calculations unchanged.

### Phase 2 Sprint 2 Live Dashboard

- Replaced the Dashboard demo/static data with live frontend API data.
- Added dashboard-only data aggregation in `apps/web/lib/dashboard-data.ts`.
- Reused existing company, client, project, room, measurement, BOQ, and quotation frontend API helpers.
- Loaded clients and projects from existing company-scoped endpoints.
- Loaded rooms, measurements, BOQ items, and quotations per project using existing project-scoped endpoints.
- Added graceful fallbacks when optional dashboard module calls fail.
- Added live dashboard cards for companies, total clients, total projects, total rooms, measurements, total BOQ amount, quotation value, pending PDFs, and quoted/approved project count.
- Added dashboard sections for recent projects, recent quotations, project status summary, and recent activity.
- Added loading, empty, and error states.
- Kept the clean professional SaaS UI style.
- Verified `next build` passes for `apps/web`.
- Verified `tsc --noEmit` passes for `apps/web`.
- Left backend APIs, working feature pages, PDF, BOQ, quotation flows, and calculation logic unchanged.

### Current Status

- Frontend foundation is implemented, master data pages are connected for companies, clients, projects, and rooms, Measurements UI is connected to the backend measurement engine, BOQ UI is connected to the backend BOQ engine, and Quotation UI with PDF actions is connected to the backend quotation engine.
- Backend foundation is implemented for health, companies, company members, clients, projects, rooms, measurement rows, measurement deductions, BOQ items, quotations, quotation lines, and quotation PDF generation.
- Database schema is a draft and should be reviewed before applying to Supabase.

### Next Suggested Tasks

1. Review schema and API naming.
2. Scaffold FastAPI app with auth middleware and health endpoint.
3. Scaffold Next.js app shell with Tailwind and shadcn/ui.
4. Add Supabase local development configuration.
5. Implement company setup flow.
