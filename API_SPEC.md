# MeasureQuote OS - API Spec Draft

## Overview

Backend: FastAPI.

Authentication: Supabase Auth JWT passed as `Authorization: Bearer <token>`.

Base path: `/api/v1`.

All company-scoped endpoints must verify that the authenticated user belongs to the target company.

Current backend foundation implements only:

- Health check
- Companies
- Company members
- Clients
- Projects
- Rooms
- Project documents
- Measurement rows
- Measurement deductions
- BOQ items
- Quotations
- Quotation lines
- Quotation PDF generation

Variation endpoints and Supabase Storage PDF upload remain specified for later implementation.

## Common Conventions

- IDs are UUID strings.
- Timestamps use ISO 8601.
- Monetary values use decimals represented as JSON numbers or strings after implementation review.
- Mutation endpoints return the updated resource.
- List endpoints should support pagination with `limit` and `offset`.
- Delete endpoints should archive where the schema supports archival status.

## Health

### GET /health

Returns backend health.

## Companies

### POST /api/v1/companies

Create a company and owner membership for the authenticated user. Company profile supports PDF branding fields including `address`, `website`, `gst_number`, `logo_url`, and `digital_seal_url`, payment fields including bank and UPI details, plus quotation defaults `default_terms` and `default_notes`.

### GET /api/v1/companies

List companies available to the authenticated user.

### GET /api/v1/companies/{company_id}

Get company details.

### PATCH /api/v1/companies/{company_id}

Update company settings, including default unit system, PDF branding fields (`address`, `website`, `gst_number`, `logo_url`, `digital_seal_url`), payment fields, and quotation defaults (`default_terms`, `default_notes`).

## Company Members

### GET /api/v1/companies/{company_id}/members

List company members.

### POST /api/v1/companies/{company_id}/members

Add company member by Supabase Auth user ID.

### GET /api/v1/companies/{company_id}/members/{member_id}

Get company member.

### PATCH /api/v1/companies/{company_id}/members/{member_id}

Update company member role.

### DELETE /api/v1/companies/{company_id}/members/{member_id}

Remove company member.

## Clients

### GET /api/v1/companies/{company_id}/clients

List clients.

### POST /api/v1/companies/{company_id}/clients

Create client.

### GET /api/v1/companies/{company_id}/clients/{client_id}

Get client.

### PATCH /api/v1/companies/{company_id}/clients/{client_id}

Update client.

### POST /api/v1/companies/{company_id}/clients/{client_id}/archive

Archive client.

### DELETE /api/v1/companies/{company_id}/clients/{client_id}

Archive client.

## Projects

### GET /api/v1/companies/{company_id}/projects

List projects.

### POST /api/v1/companies/{company_id}/projects

Create project.

### GET /api/v1/companies/{company_id}/projects/{project_id}

Get project.

### PATCH /api/v1/companies/{company_id}/projects/{project_id}

Update project.

### DELETE /api/v1/companies/{company_id}/projects/{project_id}

Archive project by setting status to archived.

## Rooms

### GET /api/v1/companies/{company_id}/projects/{project_id}/rooms

List rooms.

### POST /api/v1/companies/{company_id}/projects/{project_id}/rooms

Create room.

### GET /api/v1/companies/{company_id}/projects/{project_id}/rooms/{room_id}

Get room.

### PATCH /api/v1/companies/{company_id}/projects/{project_id}/rooms/{room_id}

Update room.

### DELETE /api/v1/companies/{company_id}/projects/{project_id}/rooms/{room_id}

Delete room when it has no dependent measurement rows.

## Project Documents

Project document files are stored in the private Supabase Storage bucket `project-documents`.
The backend stores metadata in `project_documents` and keeps every record company- and project-scoped.

Storage path convention:

```text
{company_id}/{project_id}/{filename}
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

Supported uploads:

- PDF
- PNG, JPG, JPEG, WEBP
- DOCX
- XLSX
- DWG exports when allowed by the browser

### GET /api/v1/companies/{company_id}/projects/{project_id}/documents

List project document metadata. Optional query params: `document_type`, `search`, `sort`, `limit`, and `offset`.

### POST /api/v1/companies/{company_id}/projects/{project_id}/documents

Create project document metadata after a successful Supabase Storage upload.

Payload:

- `document_name`
- `document_type`
- `storage_path`
- `file_size`
- `mime_type`
- `notes`

The backend validates that `storage_path` starts with `{company_id}/{project_id}/`.

### GET /api/v1/companies/{company_id}/projects/{project_id}/documents/{document_id}

Get project document metadata.

### PATCH /api/v1/companies/{company_id}/projects/{project_id}/documents/{document_id}

Update document name, type, or notes.

### DELETE /api/v1/companies/{company_id}/projects/{project_id}/documents/{document_id}

Delete project document metadata. The frontend deletes the matching Supabase Storage object as part of the document delete flow.

## Measurements

Measurement payloads should include:

- `input_unit`: mm, cm, m, inch, ft, sqft, sqm, sqmm, sqinch, rft, nos, or pcs.
- `output_unit`: mm, cm, m, inch, ft, sqft, sqm, sqmm, sqinch, rft, nos, or pcs.
- `calculation_type`: area_length_width, area_length_height, wall_area_length_width_height, running_length, manual_quantity, or volume_length_width_height.
- `length`, `width`, and `height` as optional decimal dimensions.
- `quantity` and `nos` multipliers.
- `wastage_percent` for measurement rows.

The company default unit system is used to preselect sensible units, but each measurement row and deduction must persist its explicit unit choices.

Calculated fields are stored in the database:

- `base_quantity`
- `deduction_quantity`
- `final_quantity`

Validation rules:

- Dimensions cannot be negative.
- `quantity`, `nos`, and `wastage_percent` cannot be negative.
- Area calculations require linear input units and area output units.
- Running length calculations require linear input and output units.
- Manual quantity requires matching input and output units and supports count, linear, or area units.
- Volume calculations require linear input and output units; the output unit is interpreted as the cubic basis.

### GET /api/v1/companies/{company_id}/projects/{project_id}/measurements

List project measurement rows grouped by room.

### POST /api/v1/companies/{company_id}/projects/{project_id}/rooms/{room_id}/measurements

Create measurement row and calculate derived quantities.

### PATCH /api/v1/companies/{company_id}/projects/{project_id}/measurements/{measurement_row_id}

Update measurement row and recalculate derived quantities.

### DELETE /api/v1/companies/{company_id}/projects/{project_id}/measurements/{measurement_row_id}

Delete measurement row.

### GET /api/v1/companies/{company_id}/projects/{project_id}/measurements/{measurement_row_id}/deductions

List deductions for a measurement row.

### POST /api/v1/companies/{company_id}/projects/{project_id}/measurements/{measurement_row_id}/deductions

Create deduction with its own input unit, output unit, and calculation type, then recalculate the parent measurement row.

### GET /api/v1/companies/{company_id}/projects/{project_id}/deductions/{deduction_id}

Get deduction.

### PATCH /api/v1/companies/{company_id}/projects/{project_id}/deductions/{deduction_id}

Update deduction and recalculate the parent measurement row.

### DELETE /api/v1/companies/{company_id}/projects/{project_id}/deductions/{deduction_id}

Delete deduction and recalculate the parent measurement row.

### GET /api/v1/companies/{company_id}/projects/{project_id}/measurements/{measurement_row_id}/history

List measurement history entries for a measurement row.

## BOQ

### POST /api/v1/companies/{company_id}/projects/{project_id}/boq/generate

Generate or regenerate BOQ items from measurement rows.

Generation behavior:

- Reads all `measurement_rows` for the project.
- Creates `boq_items` from measurement rows.
- Uses `measurement_rows.final_quantity` as BOQ `quantity`.
- Copies `measurement_rows.item_name` into BOQ `description`.
- Copies `measurement_rows.output_unit` into BOQ `unit`.
- Preserves `source_measurement_row_id`.
- Sets `rate` to 0.
- Sets `amount` to 0.
- Removes previously generated BOQ items with a source measurement row before regenerating.

### POST /api/v1/companies/{company_id}/projects/{project_id}/boq

Create manual BOQ item.

### GET /api/v1/companies/{company_id}/projects/{project_id}/boq

List BOQ items.

### GET /api/v1/companies/{company_id}/projects/{project_id}/boq/{boq_item_id}

Get BOQ item.

### PATCH /api/v1/companies/{company_id}/projects/{project_id}/boq/{boq_item_id}

Update BOQ description, quantity, unit, rate, or sort order. Whenever `quantity` or `rate` changes, backend recalculates `amount = quantity * rate`.

### DELETE /api/v1/companies/{company_id}/projects/{project_id}/boq/{boq_item_id}

Delete BOQ item.

## Quotations

### POST /api/v1/companies/{company_id}/projects/{project_id}/quotations/generate

Generate a quotation from BOQ items.

Generation behavior:

- Reads all `boq_items` for the project.
- Creates one quotation header.
- Copies BOQ items into `quotation_lines`.
- Preserves `boq_item_id`.
- Copies description, unit, quantity, rate, and amount.
- Calculates subtotal from quotation line amounts.
- Supports `discount_amount`.
- Supports `tax_percent`.
- Calculates `tax_amount`.
- Calculates `total`.
- Uses database-backed quotation number format `MQ-{YEAR}-{SEQUENCE}`, for example `MQ-2026-0001`.
- Every newly generated quotation receives the next company/year sequence number without overwriting old quotations.
- If quotations already exist for the project, creates the next version while keeping existing quotation numbers unchanged.

Totals:

- `subtotal = sum(line amounts)`
- `tax_amount = (subtotal - discount_amount) * tax_percent / 100`
- `total = subtotal - discount_amount + tax_amount`

### GET /api/v1/companies/{company_id}/projects/{project_id}/quotations

List project quotations.

### GET /api/v1/companies/{company_id}/quotations/{quotation_id}

Get quotation with lines.

### PATCH /api/v1/companies/{company_id}/quotations/{quotation_id}

Update quotation status, terms, notes, discount amount, or tax percent.

### DELETE /api/v1/companies/{company_id}/quotations/{quotation_id}

Delete quotation only when status is draft.

### POST /api/v1/companies/{company_id}/quotations/{quotation_id}/lines

Create quotation line and recalculate quotation totals.

### GET /api/v1/companies/{company_id}/quotations/{quotation_id}/lines

List quotation lines.

### GET /api/v1/companies/{company_id}/quotation-lines/{quotation_line_id}

Get quotation line.

### PATCH /api/v1/companies/{company_id}/quotation-lines/{quotation_line_id}

Update quotation line description, unit, quantity, rate, sort order, or BOQ item reference. Recalculates line amount and quotation totals.

### DELETE /api/v1/companies/{company_id}/quotation-lines/{quotation_line_id}

Delete quotation line and recalculate quotation totals.

### POST /api/v1/companies/{company_id}/projects/{project_id}/quotations/{quotation_id}/pdf

Generate and persist a quotation PDF locally in development under `apps/api/generated_pdfs/`.

Behavior:

- Reads the company, project, client, quotation, and quotation lines.
- Generates a ReportLab PDF with company details, quotation metadata, client/project details, line item table, subtotal, discount, tax, grand total, terms, notes, and authorized signature section. PDF terms use `quotation.terms` when present, otherwise `company.default_terms`; PDF notes use `quotation.notes` when present, otherwise `company.default_notes`.
- Updates `quotations.pdf_url`.
- Updates `quotations.pdf_generated_at`.
- Returns the updated quotation record.

### GET /api/v1/companies/{company_id}/projects/{project_id}/quotations/{quotation_id}/pdf

Download or view the latest generated quotation PDF.

Behavior:

- Requires the quotation to belong to the company and project.
- Returns `404 pdf_not_found` when no PDF has been generated or the local file is missing.
- Returns `application/pdf` when the stored local PDF exists.

## Variations

Not implemented in the current backend foundation.

### POST /api/v1/companies/{company_id}/projects/{project_id}/variations

Create variation order.

### GET /api/v1/companies/{company_id}/projects/{project_id}/variations

List project variations.

### POST /api/v1/companies/{company_id}/variations/{variation_order_id}/lines

Create variation line.

### PATCH /api/v1/companies/{company_id}/variations/{variation_order_id}

Update variation status, metadata, or client approval fields: `approved_at`, `approved_by_name`, and `client_approval_note`.

### GET /api/v1/companies/{company_id}/variations/{variation_order_id}/pdf

Generate and return variation PDF.

## Initial Error Shape

```json
{
  "detail": {
    "code": "not_found",
    "message": "Resource was not found."
  }
}
```
