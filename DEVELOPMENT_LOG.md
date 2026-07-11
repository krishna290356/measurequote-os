# QUOTEXA - Development Log

## 2026-07-11

### Quotexa Logo Replacement

- Replaced the text-based app mark with the new `apps/web/public/branding/quotexa-logo.png` image through a reusable frontend `BrandLogo` component.
- Updated the desktop sidebar, mobile dashboard header, tablet header mark, login, signup, forgot password, email verification, reset password, auth callback, and company onboarding branding areas.
- Kept the logo aspect ratio intact with fixed square display sizes: 44px in sidebar/mobile shell, 40px in the tablet header, 56px on onboarding, and 96px on auth pages.
- Preserved business logic, routes, authentication flow, database, API contracts, and existing page behavior.
- Validation: ran frontend `tsc --noEmit` and `next build` successfully.

## 2026-07-09

### App Branding Rename to QUOTEXA

- Renamed user-facing app branding to QUOTEXA across the frontend shell, mobile header, auth pages, onboarding copy, browser metadata, documentation titles, and PDF fallback text.
- Updated visible brand initials from MQ to QX in app/auth header marks while preserving quotation numbers, package names, local storage keys, environment variable names, repository paths, API routes, database schema, and business logic.
- Updated API display metadata and README/documentation labels where they present the product name, without changing package identifiers or endpoint contracts.
- Preserved the existing subtitle: Interior estimation suite.
- Validation: ran frontend TypeScript check, backend Python compile check for touched API modules, and `next build` successfully.

## 2026-07-03

### Frontend Performance Optimization Pass

- Added a short-lived company-scoped dashboard cache so Dashboard stats do not refetch repeatedly while the user stays in the same workspace; retry still forces a fresh load.
- Added request cancellation support to the shared frontend API client and wired it into global search list loading.
- Improved global search performance with a per-company search-data cache, 300ms debounce preservation, two-character minimum preservation, stale request aborts, and existing five-result group limits.
- Lazy-loaded Project Workspace documents only when the Documents tab is opened instead of fetching them during the initial workspace load.
- Updated project document upload/delete flows to patch the local documents list instead of reloading the entire workspace.
- Updated quotation PDF generation on the Quotations page, Quotation detail page, and Project Workspace to apply the returned quotation state locally instead of refetching all related project/page data.
- Preserved authentication, backend APIs, database schema, calculations, PDF layout, BOQ generation, quotation numbering, UI design, and all existing workflows.
- Validation: ran frontend `tsc --noEmit` successfully.
- Testing checklist: log in; load Dashboard; switch companies; open Clients and Projects; open a Project Workspace; open Documents tab; generate BOQ; generate PDF; use global search; verify mobile remains responsive.

### Quotation PDF Header and Detail Card Redesign

- Redesigned only the quotation PDF header, Client Details card, and Project Details card to move closer to the provided premium interior quotation reference.
- Rebuilt the header programmatically in ReportLab with a larger logo area, company-name/title hierarchy, tagline fallback, gold vertical separators, right-side contact information, vector badge icons, and a thin gold divider.
- Replaced the old client/project details block with two aligned premium white cards using gold circular icon badges, navy title pills, muted uppercase labels, bold values, subtle borders, and row separators.
- Preserved dynamic company/client/project data, original casing for company contact values, and graceful fallbacks when logo, website, GST, address, email, or other optional fields are missing.
- Kept room-wise pricing tables, room summaries, totals, GST calculations, quotation numbering, payment details, UPI QR, signature section, footer, and all business logic unchanged.
- Validation: compiled the touched PDF service, generated a sample quotation PDF from dynamic data, and confirmed core header/detail/room section text is present. Visual raster verification could not be completed because Poppler renderer binaries are unavailable in this environment.

### Company Financial Details and PDF Payment Section

- Added company payment profile fields for bank account holder, bank name, account number, IFSC, branch, UPI ID, and UPI QR URL.
- Extended backend company create, update, and read schemas/endpoints with explicit canonical projections for the new payment fields.
- Added Supabase migration `0005_company_payment_details.sql` to add the payment fields without changing existing relationships.
- Added Settings Payment Details UI with editable bank/UPI fields, UPI QR upload to the existing `company-assets` bucket, preview support, and immediate company state refresh after save.
- Added a premium Payment Details block near the end of quotation PDFs that gracefully hides empty fields and renders the UPI QR code when available.
- Preserved authentication, clients, projects, rooms, measurements, BOQ calculations, quotation calculations, quotation numbering, PDF totals, GST calculations, logo upload, and digital seal upload behavior.
- Validation: ran frontend `tsc --noEmit` successfully and compiled touched backend company/PDF modules with bundled Python successfully.
- Testing checklist: save bank details; refresh and confirm values remain; upload UPI QR and confirm preview; generate quotation PDF and confirm payment details appear; confirm old companies without bank details still generate PDFs; confirm logo and digital seal upload still work.

### Global Workspace Search

- Replaced the inert dashboard/header search input with a real company-scoped global search dropdown.
- Added frontend-side search across clients, projects, rooms, and quotations using existing authenticated APIs only; no backend endpoint or database schema change was required.
- Search now debounces input, starts at two characters, limits each result group to five items, shows loading/error/empty states, and groups results by Clients, Projects, Rooms, and Quotations.
- Added keyboard support for Arrow Up, Arrow Down, Enter, and Escape, plus click navigation to Clients, Project Workspace, project Rooms tab, and quotation detail pages.
- Added Project Workspace tab URL handling so room search results can open the Rooms tab directly.
- Preserved authentication, company/client/project/measurement/BOQ/quotation/PDF/gallery/dashboard business logic and existing header visibility rules.
- Validation: ran `tsc --noEmit` for the frontend successfully.
- Testing checklist: search a client by name, phone, email, and billing address; search a project by name and site address; search a room by name; search a quotation by quotation number; search unknown text and confirm “No results found”; click each result type and confirm the expected page opens; switch company and confirm results do not show the previous company.

### Production Authentication Completion

- Added Supabase Auth email verification flow with signup redirect to a verification notice, resend verification email action, and auth callback handling.
- Prevented unverified signed-in users from entering protected app routes until their email is verified.
- Added Forgot Password and Reset Password pages using Supabase password recovery and password update flows.
- Added Account Security password-change form in Settings for logged-in users.
- Preserved the required session routing flow: logged out users go to Login, logged-in users without a company go to Company Setup, and logged-in users with a company go to Dashboard.
- Kept company, client, project, measurement, BOQ, quotation, PDF, gallery, dashboard logic, backend logic, database logic, routing targets, and calculations unchanged.
- Validation: ran `tsc --noEmit` for the frontend successfully.
- Testing checklist: new signup sends verification email; unverified user cannot enter app; resend verification works; verified user can sign in; forgot password email sends; reset link sets a new password; new password works; Settings password change works; logged-out users go to Login; logged-in users without company go to Company Setup; logged-in users with company go to Dashboard.

### Permanent Quotation Numbering Fix

- Added a repair migration for `quotation_number_sequences` that creates the table when missing, backfills per-company/year next sequences from existing quotation numbers, and seeds current-year rows for companies without quotations.
- Hardened quotation number allocation so sequence rows are synchronized with existing quotations, locked per company/year, checked for existing quotation numbers, and advanced until a free number is found.
- Updated quotation generation so existing projects reuse their latest quotation number and increment version, while new projects receive the next available company-specific quotation number.
- Added project-level advisory locking and duplicate-key retry handling so stale sequences or concurrent requests do not leak raw duplicate key errors.
- Preserved company isolation: different companies can independently use the same formatted quotation number while uniqueness remains enforced within each company.
- Kept BOQ calculations, measurement logic, PDF layout, company settings, authentication, clients, projects, frontend UI, and quotation totals unchanged.
- Validation: ran Python compile check for the quotation route successfully.
- Testing checklist: existing company with old quotations generates successfully; new company starts at `MQ-YYYY-0001`; same company next new project gets `MQ-YYYY-0002`; another company can also use `MQ-YYYY-0001`; regenerating the same project increments version; no duplicate key error appears.

### Workspace Header Visibility Cleanup

- Removed the visual Project Workspace workflow/progress stepper section for Measurements, BOQ, Quotation, PDF, and Approved/Completed.
- Changed the shared command header so it renders only on the Dashboard route and is hidden on Clients, Projects, Site Gallery, Settings, Project Workspace, and other non-dashboard pages.
- Kept desktop sidebar navigation, mobile bottom navigation, page-specific headers, project/client functionality, backend logic, API calls, routing targets, authentication, calculations, BOQ, quotations, and PDFs unchanged.
- Validation: ran `tsc --noEmit` for the frontend successfully.
- Testing instructions: open Dashboard and confirm the full command header appears; open Clients, Projects, Site Gallery, Settings, and Project Workspace and confirm the shared command header is hidden; open Project Workspace and confirm the workflow stepper is gone while action buttons remain.

### Mobile Compact Layout Refinements

- Redesigned the Projects page mobile list into compact row cards that show project name, client, site, status, and a compact actions row without repeated field labels.
- Redesigned Project Workspace Rooms and standalone Rooms mobile lists into compact row cards with room name, level, sort order, updated date, optional notes, and existing actions where available.
- Reduced only mobile Project Workspace header padding, gaps, title sizing, workflow padding, and action button heights while keeping every existing button visible.
- Hid Project Workspace quotation version history and status workflow panels below the `md` breakpoint only.
- Kept desktop/tablet layouts, backend logic, API calls, routing, state management, calculations, BOQ, quotations, PDFs, authentication, and business logic unchanged.
- Validation: ran `tsc --noEmit` for the frontend successfully.
- Testing instructions: inspect `/projects`, `/rooms`, and `/projects/{projectId}` below 768px; confirm Projects and Rooms cards are compact; confirm workspace header is shorter; confirm quotation Version history and Status workflow are hidden only on mobile; recheck desktop/tablet widths remain unchanged.

### Clients Mobile Compact List

- Redesigned only the Clients page mobile list to use compact single-row client cards with avatar, name, address, phone, email, status, edit, and archive/delete-style icon actions.
- Removed repeated mobile field labels from each client card and added truncation for long addresses and emails to avoid wrapping and excessive vertical scrolling.
- Kept desktop/tablet DataTable layout, API calls, CRUD behavior, search/filter/pagination assumptions, routing, state management, and backend logic unchanged.
- Validation: ran `tsc --noEmit` for the frontend successfully.
- Testing instructions: open `/clients` below 768px width and confirm each client appears as a compact row; verify edit and archive actions still work; open desktop width and confirm the table layout is unchanged.

### Quotation PDF Visual Refinement

- Increased quotation PDF header logo bounds by roughly 25% while preserving the existing header structure.
- Updated company header contact rows so labels remain uppercase but saved values render exactly as stored for address, phone, email, website, and GST number.
- Refined the authorized signature section with a centered digital seal, centered `FOR {company}` text, balanced spacing, and a centered gold divider.
- Kept quotation generation flow, API contracts, routing, database logic, numbering, GST/tax logic, calculations, logo upload, digital seal upload, pagination, footer behavior, and business logic unchanged.
- Testing instructions: regenerate an existing quotation PDF; confirm email/website/GST/address/phone casing matches Settings exactly; confirm the logo is larger; confirm the seal and `FOR {company}` are centered in the signature block.

## 2026-06-30

### Backend Company Canonical Response Fix

- Fixed backend company API responses so create, list, get, and update return explicit canonical fields instead of wildcard database rows.
- Ensured `PATCH /companies/{id}` saves and returns `website`, `gst_number`, and `digital_seal_url`.
- Ensured `GET /companies` and `GET /companies/{id}` return `website`, `gst_number`, and `digital_seal_url` for Settings reloads.
- Prevented legacy `tax_label` or `seal_url` columns from leaking in company API responses while preserving safe legacy update normalization.
- Kept frontend, authentication, clients, projects, measurements, BOQ, quotations, PDF totals, and unrelated modules unchanged.
- Testing instructions: save GST Number and Website in Settings; confirm the PATCH response includes `gst_number` and `website`; refresh Settings and confirm values remain; upload/save a digital seal and confirm the response includes `digital_seal_url`.

## 2026-06-28

### Company Settings UI State Reflection Fix

- Fixed Company Settings UI state after successful company saves by adding a company-context `upsertCompany` helper.
- Updated Settings save flow to immediately merge the PATCH/POST response into local company state after base company save, logo upload save, and digital seal upload save.
- Kept the final company refetch after save so refresh/logout/login behavior continues to use backend data while the selected company card updates immediately.
- Added backend company response canonicalization so list/get/update responses map legacy `tax_label` to `gst_number` and legacy `seal_url` to `digital_seal_url` when older database rows still contain those fields.
- Preserved canonical frontend payload fields: `website`, `gst_number`, and `digital_seal_url`.
- Kept authentication, clients, projects, measurements, BOQ, quotation calculations, PDF totals, and unrelated modules unchanged.
- Testing instructions: save website, GST Number, and digital seal in Settings; verify the selected company card updates immediately; refresh/logout/login and confirm the values remain; generate a PDF and confirm website, GST, address, and seal appear.

### Company Settings Persistence Source Fix

- Re-traced the complete Company Settings flow from form fields, save handler, API client, backend schema, PATCH endpoint, database columns, GET company response, company context, selected company card, and PDF generation.
- Confirmed the active Settings form sends canonical `website`, `gst_number`, and `digital_seal_url` payload keys.
- Added backend PATCH normalization so stale legacy payload keys `tax_label` and `seal_url` are mapped into canonical `gst_number` and `digital_seal_url` instead of being ignored.
- Filtered company create/update SQL data to writable company columns only, preventing legacy or unexpected request keys from being written directly.
- Kept company API responses, Settings rendering, and PDF generation on canonical `website`, `gst_number`, and `digital_seal_url`.
- Kept authentication, clients, projects, measurements, BOQ, quotation calculations, PDF totals, and logo upload behavior unchanged.
- Testing instructions: save GST Number, Website, and Digital Seal in Settings; refresh and confirm the selected company card still shows all three; logout/login and confirm values remain; generate a quotation PDF and confirm address, website, GST, and digital seal appear.

### Company Settings Field Naming Canonicalization

- Standardized company profile fields end-to-end to `website`, `gst_number`, and `digital_seal_url`.
- Removed Settings usage of `tax_label` for GST and stopped sending `tax_label` in the company PATCH payload.
- Renamed frontend/API digital seal handling from `seal_url` to `digital_seal_url` for Settings payloads, responses, selected company preview, and PDF generation.
- Added a follow-up Supabase migration to add `digital_seal_url` and copy existing `seal_url` values when present for backward compatibility.
- Updated `DATABASE_SCHEMA.md` and `API_SPEC.md` to document `digital_seal_url` instead of `seal_url`.
- Kept authentication, clients, projects, measurements, BOQ, quotation calculations, PDF totals, and logo upload behavior unchanged.
- Testing instructions: save GST Number and Website in Settings, refresh and confirm both remain; upload a digital seal and confirm preview remains after refresh; generate a PDF and confirm GST, website, address, and digital seal render.

### Company Settings Persistence and PDF Details Fix

- Verified and kept `gst_number` in company API request/response models, Settings payloads, and company context refresh flow so GST remains visible after reload/login once the migration is applied.
- Added `website` to company schema, Supabase migrations, API schemas, frontend company types, Settings display, Settings edit form, and PDF company details.
- Improved Settings digital seal preview by resolving either full public URLs or stored `company-assets` storage paths and cache-busting replaced seal URLs.
- Updated quotation PDF company details to render company name, address, phone, email, website, and `GST NO` from saved company profile values with missing lines hidden gracefully.
- Added small text-safe PDF contact markers for phone, email, and website so ReportLab generation does not depend on external icon assets.
- Kept logo upload behavior, authentication, clients, projects, measurements, BOQ, quotation totals, GST/tax calculations, and database relationships unchanged.
- Testing instructions: save GST Number and Website in Settings, refresh and confirm both remain; upload a digital seal and confirm preview appears; regenerate a quotation PDF and confirm address, GST, phone/email/website markers, website, and seal render; confirm logo upload still works.

### Company Branding, PDF Footer, and Quotation Numbering Enhancements

- Added company profile fields for `gst_number` and `digital_seal_url` with Supabase migrations for fresh and existing databases.
- Added `quotation_number_sequences` for database-backed company/year quotation numbering and switched generated quotations to consume the next sequence without reusing numbers.
- Extended company create/update/read schemas and SQL to persist GST number and digital seal URL while preserving existing company fields.
- Updated Settings to show/edit GST Number, upload/preview a Digital Company Seal, and save the seal URL using the existing `company-assets` storage bucket.
- Updated quotation PDFs to pull company address, GST number, logo, and digital seal automatically from the saved company profile.
- Removed the visible quotation header block containing `QUOTATION`, quotation number, date, and version from generated PDFs.
- Changed the PDF footer so `THANK YOU FOR CHOOSING {company_name}` appears only on the last page while page numbers continue on all pages.
- Rendered the digital company seal below the Authorized Signature section when saved.
- Kept authentication, client/project/measurement/BOQ workflows, quotation calculations, PDF calculations, and unrelated database relationships unchanged.

### Auth and Onboarding Redirect Fix

- Fixed the global app shell redirect flow so unauthenticated users on protected routes, including `/onboarding/company`, are sent to `/login` instead of seeing company creation.
- Updated public-route handling so signed-in users are routed based on workspace state: no companies go to `/onboarding/company`, existing companies go to the dashboard at `/`.
- Prevented protected app pages from rendering while session/company state is unresolved, avoiding flashes of Dashboard or Create Company during redirects.
- Updated company loading so expired/unauthorized company fetch failures clear the session and return users to login instead of being treated as "no company".
- Added a page-level guard to company onboarding and kept company creation selecting the new workspace before redirecting to the dashboard.
- Kept backend logic, database schema, auth API contracts, measurements, BOQ, quotations, PDFs, and Site Gallery business logic unchanged.
- Files changed: `apps/web/components/app-shell.tsx`, `apps/web/components/company-provider.tsx`, `apps/web/app/onboarding/company/page.tsx`.
- Testing instructions: with no session open `/`, `/clients`, `/projects`, `/site-gallery`, `/settings`, and `/onboarding/company` and confirm redirect to `/login`; log in with no company and confirm `/onboarding/company`; create a company and confirm dashboard `/`; log in with an existing company and confirm dashboard `/`; expire/remove the token and confirm the next protected route returns to `/login`.

### Site Gallery Upload UX Fix

- Fixed the Site Gallery upload form so `Upload Images` becomes active as soon as at least one valid JPG, JPEG, PNG, or WEBP image is selected.
- Made project selection optional; uploads without a project now save as company-level gallery images instead of blocking on `No projects available`.
- Added multiple image selection, selected file count, selected file names, removable selected files, and per-file upload success/error feedback.
- Added a mobile `Take Photo` action using an environment camera file input that feeds into the same upload flow.
- Added Site Gallery-only folder organization with default folders, `Create Folder`, folder selection, `Uncategorized` fallback, and folder metadata on new gallery uploads.
- Updated Site Gallery storage paths for new uploads to include folder and project/company scope while preserving existing image metadata loading.
- Kept Project Documents separate and did not change authentication, company creation, clients, projects, measurements, BOQ, quotations, PDF generation, backend business logic, or database schema.
- Files changed: `apps/web/app/site-gallery/page.tsx`, `apps/web/lib/site-gallery.ts`.
- Testing instructions: open `/site-gallery`, select one image with no project selected and upload, select multiple images and upload, create a folder and upload into it, use `Take Photo` on mobile, refresh and confirm images persist, then spot-check Clients, Projects, Measurements, BOQ, Quotations, and PDF flows remain unchanged.

## 2026-06-26

### Mobile Responsive SaaS Layout Refactor

- Added a mobile-only application header with QX logo, QUOTEXA title, Interior estimation suite subtitle, and hamburger navigation.
- Added mobile-only stacked controls for full-width search, full-width company selector, New project action, signed-in user pill, and logout button.
- Added fixed mobile bottom navigation for Dashboard, Clients, Projects, Site Gallery, and Settings with active rounded state.
- Added mobile bottom padding to the main content area so the fixed bottom navigation does not cover page content.
- Updated the shared page header so mobile pages render as spacious rounded hero cards with full-width action buttons while keeping desktop layout unchanged from `md` upward.
- Updated the shared DataTable component to render mobile card lists below `md`, preserving desktop tables from `md` upward.
- Improved mobile Project Workspace tabs with horizontally scrollable pill behavior and no forced desktop table layout on small screens.
- Preserved desktop sidebar, desktop top navigation, desktop spacing, routing, auth, APIs, backend, database, calculations, and business logic.
- Testing instructions: run `cd apps/web && npm run dev`, test widths 390px, 430px, iPhone 12/13/14, and Pixel 7; verify Dashboard, Clients, Projects, Site Gallery, Settings, and Project Workspace show mobile header, stacked controls, mobile cards, scrollable workspace tabs, and fixed bottom nav without horizontal scrolling.

### Production Quotation PDF Redesign

- Redesigned the backend-generated quotation PDF into a professional Indian interior contractor quotation layout.
- Removed the old top-right quotation badge/card and replaced that header area with company information including address, phone, email, and GST number.
- Kept existing company logo rendering and improved header spacing around logo/title/company details.
- Added uppercase-only PDF presentation for headings, labels, client/project details, room names, line descriptions, terms, notes, signature, and footer text.
- Added Indian currency formatting across line amounts, room totals, subtotal, discount, GST split, and grand total.
- Grouped quotation line items by room using PDF-only joins through BOQ items, measurement rows, and rooms without changing API response models.
- Added room-wise pricing sections with room name, total quantity, unit/rate status, room total, item table, alternating row colors, and highlighted room subtotal rows.
- Added table split controls so room headings stay with their first table rows and room sections render cleanly across A4 pages.
- Replaced single tax display with SGST and CGST lines that split the existing quotation tax amount into two halves while preserving the original grand total calculation.
- Rebuilt the final summary as a premium subtotal/discount/SGST/CGST/grand-total box.
- Reworked the footer to stay fixed at the bottom of every page with centered page number, readable company details, and non-overlapping thank-you text.
- Verified with a generated multi-room sample PDF rendered to PNG: room grouping, room subtotals, SGST/CGST split, Indian number formatting, footer spacing, company details, and A4 print layout.
- Kept backend quotation calculations, measurement logic, BOQ generation logic, database schema, APIs, and authentication unchanged.

## 2026-06-25

### Room-Wise BOQ Rate Application

- Grouped Project Workspace BOQ items by room using source measurement rows and loaded room metadata.
- Added room-level pricing panels showing room name, total quantity, unit status, and room subtotal.
- Added `Room rate` inputs with `Apply rate to room` actions for each grouped room section.
- Added an optional project-level rate input with `Apply rate to all rooms` for applying one rate across the full BOQ.
- Persisted room/project rate application by updating affected BOQ items one by one through the existing BOQ update API.
- Preserved individual BOQ item editing so users can manually override a single item after room-level rate application.
- Added loading labels and success/error feedback for room-wise and project-wide rate application.
- Kept backend APIs, database schema, measurement calculations, BOQ generation logic, quotations, and PDFs unchanged.
- Testing instructions: generate BOQ from project measurements, open Project Workspace BOQ tab, enter a room rate, click `Apply rate to room`, verify all items in that room receive the rate and subtotals update, manually edit one item rate afterward, then test `Apply rate to all rooms` and verify quotation generation still uses updated BOQ amounts.

### Bulk Measurement Draft Key Fix

- Fixed duplicate React key warnings in `ProjectBulkMeasurementModal`.
- Replaced draft row identity with a guaranteed unique frontend-only `clientId`.
- Added `crypto.randomUUID()` draft id generation with a `Date.now()` plus `Math.random()` fallback.
- Ensured duplicated draft rows generate a new `clientId` and never reuse the original row identity.
- Kept backend measurement IDs, backend APIs, database schema, and measurement calculation logic unchanged.

### Bulk Measurement Entry Workflow

- Added a Project Workspace Measurements action named "+ Add Multiple Measurements".
- Added a premium bulk measurement modal with current project display, room selector, quick presets, and editable draft rows.
- Supported adding blank rows, removing rows, duplicating rows inside the modal, and creating all rows at once.
- Added quick presets for Wall, Ceiling, Flooring, TV Wall, Door Deduction, Window Deduction, Wardrobe, and Panel.
- Defaulted bulk rows to `input_unit: ft`, `output_unit: sqft`, `calculation_type: area_length_width`, `quantity: 1`, `nos: 1`, and `wastage_percent: 0`.
- Wired submit to the existing measurement create API for each row, with per-row failure reporting and workspace refresh after successful creations.
- Kept backend APIs, database schema, measurement calculations, BOQ, quotations, PDFs, and auth unchanged.
- Testing instructions: open a project workspace, go to Measurements, select a room, click "+ Add Multiple Measurements", add preset and manual rows, duplicate/remove draft rows, create all rows, verify created rows appear with calculated final quantities, then generate BOQ to confirm the new rows are included.

### Project Delete Action

- Added a Project-only Delete action on the Projects page beside Open and Edit.
- Kept Clients actions unchanged as Edit and Archive only.
- Added the required confirmation dialog with the title "Delete project?", the irreversible action warning, Cancel, and destructive Delete Project actions.
- Wired the frontend to the existing company-scoped project DELETE API and removed the deleted project from the current Projects list after success.
- Added readable success and error feedback while staying on the Projects page.
- Left backend logic, database schema, auth, measurements, BOQ, quotations, PDFs, documents, and client behavior unchanged.
- Testing instructions: run the backend and frontend, open `/projects`, click Delete on one project, cancel once, retry and confirm Delete Project, verify the project disappears from the list, then confirm Clients still only shows Edit and Archive actions.

## 2026-06-24

### Project Workspace UI Cleanup

- Removed Total Rooms, Measurement Rows, Latest Quotation, and PDF Status from the Project Workspace top summary cards.
- Kept only larger BOQ Value and Quotation Value summary cards in the Project Workspace header area.
- Removed the Timeline tab from Project Workspace navigation while keeping Overview, Rooms, Measurements, BOQ, Quotations, and Documents.
- Replaced the previous Overview tab content with a minimal Project Focus card, Financial Snapshot, and Continue Work actions.
- Continue Work buttons switch to existing workspace tabs for Rooms, Measurements, BOQ, Quotations, and Documents without creating new routes.
- Removed dead Timeline and activity feed frontend components and imports that were only used by the removed sections.
- Kept backend, database, APIs, auth, calculations, BOQ logic, quotation logic, PDF logic, and document upload logic unchanged.

### Sprint 5.2 Navigation Simplification and Site Gallery

- Simplified the sidebar navigation to Dashboard, Clients, Projects, Site Gallery, and Settings.
- Removed Rooms, Measurements, BOQ, and Quotations from the sidebar only; direct routes remain available and unchanged.
- Kept Project Workspace tabs unchanged: Overview, Rooms, Measurements, BOQ, Quotations, Documents, and Timeline.
- Kept the Project Workspace Documents tab as the official project document repository for PDFs, drawings, contracts, images, approvals, and other files.
- Added a new frontend-only `/site-gallery` page for a company-wide image gallery separate from Project Documents.
- Added Site Gallery image categories for Before Work, During Work, After Completion, Progress Update, Material Delivery, Site Inspection, Portfolio, and Other.
- Added Site Gallery upload support for JPG, JPEG, PNG, and WEBP only.
- Added Site Gallery search, project filter, client filter, category filter, newest/oldest sorting, responsive gallery cards, lightbox preview, download, and delete confirmation.
- Structured Site Gallery storage with image objects and JSON metadata sidecars in the `site-gallery` Supabase Storage bucket, avoiding backend API, database schema, and business-logic changes.
- Prepared Site Gallery metadata for future AI features such as before/after comparison, progress analysis, portfolio generation, and marketing reel generation without implementing AI.
- Testing instructions: run `cd apps/web && npm run dev`, open `/site-gallery`, confirm sidebar items, upload an image, filter/search gallery cards, preview in lightbox, download, delete, and verify project workspace Documents still works separately.

### Dashboard Workspace Redesign

- Redesigned only the frontend Dashboard page into a cleaner premium workspace layout.
- Removed the Company, Rooms, Measurement Rows, and PDFs Pending KPI cards.
- Kept only Clients, Projects, Estimated Cost, and Revenue Pipeline KPI cards in one equal-width responsive row.
- Removed the Project Pipeline and Activity Feed dashboard sections.
- Replaced the removed sections with business-focused Recent Projects, Recent Quotations, and Quick Actions widgets.
- Recent Projects now renders clean cards with project name, client name, status, last updated date, and an Open Project button.
- Recent Quotations now renders clean cards with quotation number, client, amount, status badge, created date, and an Open button.
- Added Quick Actions buttons that navigate to existing Clients, Projects, BOQ, and Quotations pages without creating new endpoints.
- Kept dashboard data loading, backend APIs, database schema, authentication, business logic, calculations, and workflows unchanged.

## 2026-06-23

### Phase 1 Design System and UI Consistency Refactor

- Added standard QUOTEXA design tokens in `apps/web/app/globals.css` for navy/white surfaces, premium cards, table shells, focus rings, and consistent page/section spacing.
- Upgraded shared UI primitives for buttons, cards, badges, inputs, tables, data tables, form fields, form modals, page headers, empty states, error states, and loading states.
- Added reusable `LoadingSkeleton` and `SectionHeader` components for consistent module-level loading and section hierarchy.
- Standardized sticky table headers, responsive table overflow, row hover states, card radii, shadows, typography, and dialog spacing across existing pages that use shared primitives.
- Refined the main app shell, sidebar navigation, topbar, metric cards, dashboard wrapper, Project Workspace tabs, BOQ skeletons, quotation skeletons, and document/search controls to match the premium navy/white SaaS aesthetic.
- Replaced remaining page-specific spinner-style loading blocks with skeleton-style loaders where they were part of the current frontend modules.
- Kept backend APIs, database schema, authentication, measurement calculations, BOQ generation, quotation generation, PDF behavior, document logic, routing, and workflows unchanged.

## 2026-06-21

### Sprint 4.6 Professional Quotation Workspace

- Rebuilt the Project Workspace Quotations tab from a plain table into a premium card-based quotation workspace.
- Added quotation cards showing quotation number, version, status badge, total amount, created date, last updated date, and PDF status.
- Added card actions for view, edit, duplicate, generate PDF, preview PDF, download PDF, and delete with confirmation.
- Added version history for all project quotation versions, with the latest version highlighted as current.
- Added read-only version switching because backend restore is not available.
- Added quotation status workflow display for Draft, Sent, Viewed, Approved, Rejected, and Expired.
- Kept backend-compatible status updates by mapping Approved to existing `accepted` status and showing Viewed as read-only.
- Added edit modal support for status, discount, tax, client-visible notes, and internal notes using existing quotation header fields.
- Kept existing quotation generation, duplication via existing generate endpoint, PDF generation, PDF preview/download, authentication, APIs, database schema, and quotation calculations unchanged.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.

### Sprint 4.5 Project Document Center

- Added `project_documents` to the Supabase migration with company/project scoping, uploaded user, document name/type, storage path, file size, MIME type, notes, and timestamps.
- Added RLS policies for project document metadata using existing company membership helpers.
- Added private Supabase Storage bucket setup for `project-documents` with company-folder object policies.
- Added backend Pydantic schemas for project documents.
- Added company-scoped FastAPI metadata endpoints for listing, creating, getting, updating, and deleting project documents.
- Registered the project document router under `/api/v1/companies/{company_id}/projects/{project_id}/documents`.
- Added frontend document API and private Supabase Storage helpers for upload, fetch, download, and delete.
- Added Project Workspace `Documents` tab with drag-and-drop upload, document type selection, notes, upload progress, search, type filter, newest/oldest sort, loading skeleton, empty state, image preview modal, PDF browser preview, download, and delete confirmation.
- Added document upload, delete, and download events to the Project Workspace timeline activity feed.
- Updated `DATABASE_SCHEMA.md`, `API_SPEC.md`, `PRODUCT_REQUIREMENTS.md`, `DECISIONS.md`, and `README.md` for the Project Document Center.
- Kept authentication, projects, rooms, measurements, BOQ, quotations, PDF generation, dashboard, and estimating calculations unchanged.

### Sprint 4.4 Professional BOQ Workspace

- Rebuilt the standalone `/boq` page into a professional estimating workspace using existing frontend API helpers only.
- Kept existing BOQ generation logic and backend BOQ formulas unchanged.
- Loaded rooms and measurement rows through existing endpoints to group generated BOQ items by source room.
- Added collapsible room sections with live room subtotals.
- Added premium item cards showing item name, category, quantity, unit, rate, and amount.
- Added inline editing for quantity, rate, and notes/description while preserving backend recalculation on save.
- Added live client-side recalculation for room subtotals, material cost, GST preview, and grand total before save.
- Added sticky BOQ summary for total rooms, total items, material cost, GST, and grand total.
- Added a loading skeleton, empty states, error state reuse, and responsive two-column workspace layout.
- Kept Generate Quotation navigation working through the existing `/quotations` route.
- Left backend APIs, database schema, BOQ generation logic, quotation logic, PDF generation, auth, dashboard, and project workspace flows unchanged.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.

### Sprint 4.3 Measurement Productivity

- Updated only the Project Workspace Measurements tab and shared workspace measurement helpers.
- Added measurement search by item name, category, and room name using already-loaded project measurement data.
- Added room, category, and calculation type filters without adding or changing backend endpoints.
- Added per-row duplicate action that creates a copied measurement row through the existing measurement create API with `{original item_name} Copy`.
- Added per-row `Copy values` action that copies item, room, dimensions, quantity, nos, wastage, and final quantity to the clipboard.
- Added bulk row selection with visible-row select, clear selection, bulk duplicate, and confirmed bulk delete actions.
- Added improved empty states for no rooms, no selected room, no measurements in the project, and no rows matching filters.
- Kept backend APIs, database schema, measurement calculations, BOQ, quotation, PDF, auth, dashboard, and other workspace tabs unchanged.
- Verified `tsc --noEmit` passes for `apps/web`.
- Verified `next build` passes for `apps/web`.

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
