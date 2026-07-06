alter table companies
  add column if not exists default_terms text,
  add column if not exists default_notes text;
