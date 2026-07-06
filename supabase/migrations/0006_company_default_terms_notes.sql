alter table companies
  add column if not exists default_terms text,
  add column if not exists default_notes text;

update companies
set default_terms = payment_terms
where default_terms is null
  and payment_terms is not null;

alter table companies
  drop column if exists payment_terms;
