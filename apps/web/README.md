# MeasureQuote OS Web

Next.js frontend for MeasureQuote OS.

Frontend Phase 1 foundation for the MeasureQuote OS SaaS workspace.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui

## Environment

The local API base URL is configured in `.env.local`:

```powershell
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Company logo uploads use the public Supabase Storage bucket `company-assets`. Only the Supabase anon key is used in the browser; never add the service role key to `NEXT_PUBLIC_*` variables.

## Run Locally

```powershell
cd apps/web
npm install
npm run dev
```

The frontend runs at `http://localhost:3000`.

## Current Scope

- App shell with sidebar, topbar, and main content area
- Dashboard, Clients, Projects, Measurements, BOQ, Quotations, and Settings pages
- shadcn-style UI primitives for cards, buttons, inputs, badges, and tables
- API client utility in `lib/api.ts`
- Supabase Auth login, signup, logout, current-session loading, and company onboarding
- Company selector and master data API wiring
- Live companies, clients, projects, and rooms pages
- Live measurements page with rows, deductions, calculated quantities, and history
- Live BOQ page with generation, editing, deletion, and totals
- Live quotations page with generation, header updates, line details, and PDF actions
- Company logo upload to Supabase Storage from Settings
- Demo data remains on dashboard until later phases

## Deferred

- Complex measurement entry forms
- Backend changes
