create extension if not exists "pgcrypto";

create type unit_system as enum ('metric', 'imperial');
create type company_role as enum ('owner', 'admin', 'estimator', 'viewer');
create type project_status as enum ('draft', 'measuring', 'quoted', 'approved', 'completed', 'archived');
create type measurement_unit as enum ('mm', 'cm', 'm', 'inch', 'ft', 'sqft', 'sqm', 'sqmm', 'sqinch', 'rft', 'nos', 'pcs');
create type measurement_calculation_type as enum (
  'area_length_width',
  'area_length_height',
  'wall_area_length_width_height',
  'running_length',
  'manual_quantity',
  'volume_length_width_height'
);
create type quotation_status as enum ('draft', 'sent', 'accepted', 'rejected', 'expired');
create type variation_status as enum ('draft', 'sent', 'approved', 'rejected');
create type variation_change_type as enum ('addition', 'deduction', 'revision');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  email text,
  phone text,
  website text,
  address text,
  gst_number text,
  logo_url text,
  digital_seal_url text,
  default_unit_system unit_system not null default 'metric',
  currency_code char(3) not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table company_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role company_role not null default 'viewer',
  created_at timestamptz not null default now(),
  unique (company_id, user_id)
);

create table clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  billing_address text,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  client_id uuid not null references clients(id) on delete restrict,
  name text not null,
  project_type text,
  site_address text,
  status project_status not null default 'draft',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table rooms (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  level text,
  sort_order integer not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table project_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  uploaded_by uuid references auth.users(id) on delete set null,
  document_name text not null,
  document_type text not null check (
    document_type in (
      'Floor Plan',
      'Site Photo',
      'Quotation',
      'Invoice',
      'Approval',
      'Contract',
      'Electrical Drawing',
      'Plumbing Drawing',
      '3D Design',
      'Material Sample',
      'Other'
    )
  ),
  storage_path text not null,
  file_size bigint not null check (file_size >= 0),
  mime_type text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, project_id, storage_path)
);

create table measurement_rows (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  room_id uuid not null references rooms(id) on delete cascade,
  item_name text not null,
  category text,
  input_unit measurement_unit not null,
  output_unit measurement_unit not null,
  calculation_type measurement_calculation_type not null,
  length numeric(12,3),
  width numeric(12,3),
  height numeric(12,3),
  quantity numeric(12,3) not null default 1 check (quantity >= 0),
  nos numeric(12,3) not null default 1 check (nos >= 0),
  base_quantity numeric(14,3) not null default 0 check (base_quantity >= 0),
  deduction_quantity numeric(14,3) not null default 0 check (deduction_quantity >= 0),
  wastage_percent numeric(6,3) not null default 0 check (wastage_percent >= 0),
  final_quantity numeric(14,3) not null default 0 check (final_quantity >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table measurement_deductions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  measurement_row_id uuid not null references measurement_rows(id) on delete cascade,
  label text not null,
  input_unit measurement_unit not null,
  output_unit measurement_unit not null,
  calculation_type measurement_calculation_type not null,
  length numeric(12,3),
  width numeric(12,3),
  height numeric(12,3),
  quantity numeric(12,3) not null default 1 check (quantity >= 0),
  deduction_quantity numeric(14,3) not null default 0 check (deduction_quantity >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table measurement_history (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  measurement_row_id uuid references measurement_rows(id) on delete set null,
  measurement_deduction_id uuid references measurement_deductions(id) on delete set null,
  entity_type text not null check (entity_type in ('measurement_row', 'measurement_deduction')),
  action text not null check (action in ('create', 'update', 'delete')),
  old_values jsonb,
  new_values jsonb,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id) on delete set null
);

create table boq_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  source_measurement_row_id uuid references measurement_rows(id) on delete set null,
  description text not null,
  unit measurement_unit not null,
  quantity numeric(14,3) not null check (quantity >= 0),
  rate numeric(14,2) not null default 0 check (rate >= 0),
  amount numeric(14,2) not null default 0 check (amount >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table quotations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  quotation_number text not null,
  version integer not null default 1 check (version > 0),
  status quotation_status not null default 'draft',
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(14,2) not null default 0 check (discount_amount >= 0),
  tax_percent numeric(6,3) not null default 0 check (tax_percent >= 0),
  tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  pdf_url text,
  pdf_generated_at timestamptz,
  terms text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, quotation_number, version)
);

create table quotation_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  quotation_id uuid not null references quotations(id) on delete cascade,
  boq_item_id uuid references boq_items(id) on delete set null,
  description text not null,
  unit measurement_unit not null,
  quantity numeric(14,3) not null check (quantity >= 0),
  rate numeric(14,2) not null default 0 check (rate >= 0),
  amount numeric(14,2) not null default 0 check (amount >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table quotation_number_sequences (
  company_id uuid not null references companies(id) on delete cascade,
  year integer not null check (year >= 2000),
  next_sequence integer not null default 1 check (next_sequence > 0),
  updated_at timestamptz not null default now(),
  primary key (company_id, year)
);

create table variation_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  quotation_id uuid references quotations(id) on delete set null,
  variation_number text not null,
  status variation_status not null default 'draft',
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  approved_at timestamptz,
  approved_by_name text,
  client_approval_note text,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, variation_number)
);

create table variation_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  variation_order_id uuid not null references variation_orders(id) on delete cascade,
  change_type variation_change_type not null,
  description text not null,
  unit measurement_unit not null,
  quantity numeric(14,3) not null check (quantity >= 0),
  rate numeric(14,2) not null default 0 check (rate >= 0),
  amount numeric(14,2) not null default 0 check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index company_members_user_id_idx on company_members(user_id);
create index clients_company_id_idx on clients(company_id);
create index projects_company_id_idx on projects(company_id);
create index projects_client_id_idx on projects(client_id);
create index rooms_project_id_idx on rooms(project_id);
create index project_documents_project_id_idx on project_documents(project_id);
create index project_documents_company_id_idx on project_documents(company_id);
create index measurement_rows_project_id_idx on measurement_rows(project_id);
create index measurement_rows_room_id_idx on measurement_rows(room_id);
create index measurement_deductions_row_id_idx on measurement_deductions(measurement_row_id);
create index measurement_history_row_id_idx on measurement_history(measurement_row_id);
create index measurement_history_project_id_idx on measurement_history(project_id);
create index boq_items_project_id_idx on boq_items(project_id);
create index quotations_project_id_idx on quotations(project_id);
create index quotation_lines_quotation_id_idx on quotation_lines(quotation_id);
create index variation_orders_project_id_idx on variation_orders(project_id);
create index variation_lines_order_id_idx on variation_lines(variation_order_id);

create or replace function is_company_member(target_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from company_members
    where company_id = target_company_id
      and user_id = auth.uid()
  );
$$;

create or replace function has_company_role(target_company_id uuid, allowed_roles company_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from company_members
    where company_id = target_company_id
      and user_id = auth.uid()
      and role = any(allowed_roles)
  );
$$;

alter table profiles enable row level security;
alter table companies enable row level security;
alter table company_members enable row level security;
alter table clients enable row level security;
alter table projects enable row level security;
alter table rooms enable row level security;
alter table project_documents enable row level security;
alter table measurement_rows enable row level security;
alter table measurement_deductions enable row level security;
alter table measurement_history enable row level security;
alter table boq_items enable row level security;
alter table quotations enable row level security;
alter table quotation_lines enable row level security;
alter table variation_orders enable row level security;
alter table variation_lines enable row level security;

create policy "profiles are visible to self"
on profiles for select
using (id = auth.uid());

create policy "profiles are editable by self"
on profiles for all
using (id = auth.uid())
with check (id = auth.uid());

create policy "companies visible to members"
on companies for select
using (is_company_member(id));

create policy "companies editable by owners and admins"
on companies for update
using (has_company_role(id, array['owner', 'admin']::company_role[]))
with check (has_company_role(id, array['owner', 'admin']::company_role[]));

create policy "company members visible to company members"
on company_members for select
using (is_company_member(company_id));

create policy "company members editable by owners and admins"
on company_members for all
using (has_company_role(company_id, array['owner', 'admin']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin']::company_role[]));

create policy "clients visible to company members"
on clients for select
using (is_company_member(company_id));

create policy "clients writable by company workers"
on clients for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "projects visible to company members"
on projects for select
using (is_company_member(company_id));

create policy "projects writable by company workers"
on projects for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "rooms visible to company members"
on rooms for select
using (is_company_member(company_id));

create policy "rooms writable by company workers"
on rooms for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "project documents visible to company members"
on project_documents for select
using (is_company_member(company_id));

create policy "project documents writable by company workers"
on project_documents for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "measurement rows visible to company members"
on measurement_rows for select
using (is_company_member(company_id));

create policy "measurement rows writable by company workers"
on measurement_rows for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "measurement deductions visible to company members"
on measurement_deductions for select
using (is_company_member(company_id));

create policy "measurement deductions writable by company workers"
on measurement_deductions for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "measurement history visible to company members"
on measurement_history for select
using (is_company_member(company_id));

create policy "measurement history writable by company workers"
on measurement_history for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "boq items visible to company members"
on boq_items for select
using (is_company_member(company_id));

create policy "boq items writable by company workers"
on boq_items for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "quotations visible to company members"
on quotations for select
using (is_company_member(company_id));

create policy "quotations writable by company workers"
on quotations for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "quotation lines visible to company members"
on quotation_lines for select
using (is_company_member(company_id));

create policy "quotation lines writable by company workers"
on quotation_lines for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "variation orders visible to company members"
on variation_orders for select
using (is_company_member(company_id));

create policy "variation orders writable by company workers"
on variation_orders for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

create policy "variation lines visible to company members"
on variation_lines for select
using (is_company_member(company_id));

create policy "variation lines writable by company workers"
on variation_lines for all
using (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]))
with check (has_company_role(company_id, array['owner', 'admin', 'estimator']::company_role[]));

insert into storage.buckets (id, name, public)
values ('project-documents', 'project-documents', false)
on conflict (id) do nothing;

create policy "project document files visible to company members"
on storage.objects for select
using (
  bucket_id = 'project-documents'
  and is_company_member(((storage.foldername(name))[1])::uuid)
);

create policy "project document files writable by company workers"
on storage.objects for insert
with check (
  bucket_id = 'project-documents'
  and has_company_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin', 'estimator']::company_role[])
);

create policy "project document files editable by company workers"
on storage.objects for update
using (
  bucket_id = 'project-documents'
  and has_company_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin', 'estimator']::company_role[])
)
with check (
  bucket_id = 'project-documents'
  and has_company_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin', 'estimator']::company_role[])
);

create policy "project document files deletable by company workers"
on storage.objects for delete
using (
  bucket_id = 'project-documents'
  and has_company_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin', 'estimator']::company_role[])
);
