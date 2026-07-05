alter table companies
  add column if not exists bank_account_holder text,
  add column if not exists bank_name text,
  add column if not exists bank_account_number text,
  add column if not exists bank_ifsc text,
  add column if not exists bank_branch text,
  add column if not exists upi_id text,
  add column if not exists upi_qr_url text,
  add column if not exists payment_terms text;
