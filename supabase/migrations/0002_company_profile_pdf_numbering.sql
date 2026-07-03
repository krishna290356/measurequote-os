alter table companies
  add column if not exists gst_number text,
  add column if not exists website text,
  add column if not exists digital_seal_url text;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_name = 'companies'
      and column_name = 'seal_url'
      and table_schema = 'public'
  ) then
    update companies
    set digital_seal_url = coalesce(digital_seal_url, seal_url)
    where digital_seal_url is null
      and seal_url is not null;
  end if;
end $$;

create table if not exists quotation_number_sequences (
  company_id uuid not null references companies(id) on delete cascade,
  year integer not null check (year >= 2000),
  next_sequence integer not null default 1 check (next_sequence > 0),
  updated_at timestamptz not null default now(),
  primary key (company_id, year)
);

insert into quotation_number_sequences (company_id, year, next_sequence)
select
  company_id,
  substring(quotation_number from '^MQ-([0-9]{4})-')::integer as year,
  max(substring(quotation_number from '^MQ-[0-9]{4}-([0-9]+)$')::integer) + 1 as next_sequence
from quotations
where quotation_number ~ '^MQ-[0-9]{4}-[0-9]+$'
group by company_id, substring(quotation_number from '^MQ-([0-9]{4})-')::integer
on conflict (company_id, year) do update
set next_sequence = greatest(
      quotation_number_sequences.next_sequence,
      excluded.next_sequence
    ),
    updated_at = now();
