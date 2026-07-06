# MeasureQuote OS - Database Schema Draft

## Overview

Database: PostgreSQL hosted by Supabase.

Auth source: Supabase Auth. Application user records should reference `auth.users.id`.

Primary tenancy model: every business record belongs to a `company_id`. Backend authorization and Supabase RLS policies must ensure users can access only companies where they are members.

## Core Tables

### profiles

Application profile for each Supabase Auth user.

- `id uuid primary key references auth.users(id)`
- `full_name text`
- `phone text`
- `created_at timestamptz`
- `updated_at timestamptz`

### companies

Company account/workspace.

- `id uuid primary key`
- `name text not null`
- `legal_name text`
- `email text`
- `phone text`
- `website text`
- `address text`
- `gst_number text`
- `logo_url text`
- `digital_seal_url text`
- `bank_account_holder text`
- `bank_name text`
- `bank_account_number text`
- `bank_ifsc text`
- `bank_branch text`
- `upi_id text`
- `upi_qr_url text`
- `default_terms text`
- `default_notes text`
- `default_unit_system unit_system not null default 'metric'`
- `currency_code char(3) not null default 'INR'`
- `created_at timestamptz`
- `updated_at timestamptz`

### company_members

User membership in a company.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `user_id uuid references auth.users(id)`
- `role company_role not null`
- `created_at timestamptz`

Unique key: `(company_id, user_id)`.

### clients

Clients per company.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `name text not null`
- `email text`
- `phone text`
- `billing_address text`
- `notes text`
- `archived_at timestamptz`
- `created_at timestamptz`
- `updated_at timestamptz`

### projects

Interior projects for clients.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `client_id uuid references clients(id)`
- `name text not null`
- `project_type text`
- `site_address text`
- `status project_status not null default 'draft'`
- `notes text`
- `created_at timestamptz`
- `updated_at timestamptz`

### rooms

Room/area grouping inside a project.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `project_id uuid references projects(id)`
- `name text not null`
- `level text`
- `sort_order integer not null default 0`
- `notes text`
- `created_at timestamptz`
- `updated_at timestamptz`

### project_documents

Project-scoped document metadata for files stored in Supabase Storage bucket `project-documents`.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `project_id uuid references projects(id)`
- `uploaded_by uuid references auth.users(id)`
- `document_name text not null`
- `document_type text not null`
- `storage_path text not null`
- `file_size bigint not null`
- `mime_type text not null`
- `notes text`
- `created_at timestamptz`
- `updated_at timestamptz`

Storage path convention:

```text
company-id/project-id/filename
```

Supported document types:

- Floor Plan
- Site Photo
- Quotation
- Invoice
- Approval
- Contract
- Electrical Drawing
- Plumbing Drawing
- 3D Design
- Material Sample
- Other

### measurement_rows

Room-wise measurement line items.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `project_id uuid references projects(id)`
- `room_id uuid references rooms(id)`
- `item_name text not null`
- `category text`
- `input_unit measurement_unit not null`
- `output_unit measurement_unit not null`
- `calculation_type measurement_calculation_type not null`
- `length numeric(12,3)`
- `width numeric(12,3)`
- `height numeric(12,3)`
- `quantity numeric(12,3) not null default 1`
- `nos numeric(12,3) not null default 1`
- `base_quantity numeric(14,3) not null default 0`
- `deduction_quantity numeric(14,3) not null default 0`
- `wastage_percent numeric(6,3) not null default 0`
- `final_quantity numeric(14,3) not null default 0`
- `notes text`
- `created_at timestamptz`
- `updated_at timestamptz`

### measurement_deductions

Deductions applied to measurement rows.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `measurement_row_id uuid references measurement_rows(id)`
- `label text not null`
- `input_unit measurement_unit not null`
- `output_unit measurement_unit not null`
- `calculation_type measurement_calculation_type not null`
- `length numeric(12,3)`
- `width numeric(12,3)`
- `height numeric(12,3)`
- `quantity numeric(12,3) not null default 1`
- `deduction_quantity numeric(14,3) not null default 0`
- `created_at timestamptz`
- `updated_at timestamptz`

### measurement_history

Audit trail for measurement row and deduction changes.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `project_id uuid references projects(id)`
- `measurement_row_id uuid references measurement_rows(id)`
- `measurement_deduction_id uuid references measurement_deductions(id)`
- `entity_type text not null`
- `action text not null`
- `old_values jsonb`
- `new_values jsonb`
- `changed_at timestamptz`
- `changed_by uuid references auth.users(id)`

History behavior:

- Measurement row create, update, and delete actions write history.
- Measurement deduction create, update, and delete actions write history.
- Parent measurement recalculation after deduction changes also writes measurement row history.

### boq_items

Generated BOQ lines.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `project_id uuid references projects(id)`
- `source_measurement_row_id uuid references measurement_rows(id)`
- `description text not null`
- `unit measurement_unit not null`
- `quantity numeric(14,3) not null`
- `rate numeric(14,2) not null default 0`
- `amount numeric(14,2) not null default 0`
- `sort_order integer not null default 0`
- `created_at timestamptz`
- `updated_at timestamptz`

### quotations

Quotation header and totals.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `project_id uuid references projects(id)`
- `quotation_number text not null`
- `version integer not null default 1`
- `status quotation_status not null default 'draft'`
- `subtotal numeric(14,2) not null default 0`
- `discount_amount numeric(14,2) not null default 0`
- `tax_percent numeric(6,3) not null default 0`
- `tax_amount numeric(14,2) not null default 0`
- `total numeric(14,2) not null default 0`
- `pdf_url text`
- `pdf_generated_at timestamptz`
- `terms text`
- `notes text`
- `created_at timestamptz`
- `updated_at timestamptz`

Unique key: `(company_id, quotation_number, version)`.

### quotation_number_sequences

Database-backed quotation numbering cursor per company and year.

- `company_id uuid references companies(id)`
- `year integer not null`
- `next_sequence integer not null default 1`
- `updated_at timestamptz`

Primary key: `(company_id, year)`.

### quotation_lines

Quotation line items copied from BOQ items.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `quotation_id uuid references quotations(id)`
- `boq_item_id uuid references boq_items(id)`
- `description text not null`
- `unit measurement_unit not null`
- `quantity numeric(14,3) not null`
- `rate numeric(14,2) not null default 0`
- `amount numeric(14,2) not null default 0`
- `sort_order integer not null default 0`
- `created_at timestamptz`
- `updated_at timestamptz`

### variation_orders

Variation records after an original quotation.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `project_id uuid references projects(id)`
- `quotation_id uuid references quotations(id)`
- `variation_number text not null`
- `status variation_status not null default 'draft'`
- `subtotal numeric(14,2) not null default 0`
- `tax_amount numeric(14,2) not null default 0`
- `total numeric(14,2) not null default 0`
- `approved_at timestamptz`
- `approved_by_name text`
- `client_approval_note text`
- `reason text`
- `created_at timestamptz`
- `updated_at timestamptz`

### variation_lines

Variation additions/deductions/revisions.

- `id uuid primary key`
- `company_id uuid references companies(id)`
- `variation_order_id uuid references variation_orders(id)`
- `change_type variation_change_type not null`
- `description text not null`
- `unit measurement_unit not null`
- `quantity numeric(14,3) not null`
- `rate numeric(14,2) not null default 0`
- `amount numeric(14,2) not null default 0`
- `created_at timestamptz`
- `updated_at timestamptz`

## Draft Enums

- `unit_system`: metric, imperial
- `company_role`: owner, admin, estimator, viewer
- `project_status`: draft, measuring, quoted, approved, completed, archived
- `measurement_unit`: mm, cm, m, inch, ft, sqft, sqm, sqmm, sqinch, rft, nos, pcs
- `measurement_calculation_type`: area_length_width, area_length_height, wall_area_length_width_height, running_length, manual_quantity, volume_length_width_height
- `quotation_status`: draft, sent, accepted, rejected, expired
- `variation_status`: draft, sent, approved, rejected
- `variation_change_type`: addition, deduction, revision

## RLS Direction

- Enable RLS on all application tables.
- A user can read/write company-scoped records only when they have a matching `company_members` row.
- Only owners/admins should update company settings and membership.
- Estimators can manage clients, projects, measurements, BOQs, quotations, and variations.
- Viewers can read but not mutate business records.

## Calculation Direction

The backend should calculate and persist derived quantities:

- `base_quantity = calculated output quantity from input dimensions, input_unit, output_unit, calculation_type, quantity, and nos`
- `deduction_quantity = sum(measurement_deductions.deduction_quantity)`
- `final_quantity = (base_quantity - deduction_quantity) * (1 + wastage_percent / 100)`
- `boq_items.amount = quantity * rate`
- `quotations.total = subtotal - discount_amount + tax_amount`

Calculation types:

- `area_length_width`: calculate area from length and width.
- `area_length_height`: calculate area from length and height.
- `wall_area_length_width_height`: calculate wall surface area from room perimeter and height.
- `running_length`: calculate linear quantity from length.
- `manual_quantity`: use the entered quantity as the base quantity.
- `volume_length_width_height`: calculate volume from length, width, and height. Until dedicated volume units are added, `output_unit` uses the linear unit as the cubic basis, for example `m` for cubic meters and `ft` for cubic feet.

Unit behavior:

- `companies.default_unit_system` remains the company-level preference.
- Each measurement row and deduction stores `input_unit` and `output_unit` so a company default can be overridden per line.
- `input_unit` describes entered dimensions.
- `output_unit` describes the calculated quantity used for BOQ and quotation generation.
