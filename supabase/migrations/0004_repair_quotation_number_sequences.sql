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

insert into quotation_number_sequences (company_id, year, next_sequence)
select
  id,
  extract(year from now())::integer,
  1
from companies
on conflict (company_id, year) do nothing;
