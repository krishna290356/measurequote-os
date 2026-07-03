alter table companies
  add column if not exists gst_number text,
  add column if not exists website text,
  add column if not exists digital_seal_url text;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'companies'
      and column_name = 'seal_url'
  ) then
    update companies
    set digital_seal_url = coalesce(digital_seal_url, seal_url)
    where digital_seal_url is null
      and seal_url is not null;
  end if;
end $$;
