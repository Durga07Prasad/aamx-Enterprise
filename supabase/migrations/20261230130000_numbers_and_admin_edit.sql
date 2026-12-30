-- Sale invoices become AMX/001/26-27 and stock IDs AMX/ST/001/26-27, and
-- Admins can change records. Deleting stays with the Super Admin.

-- ── Sale invoice numbers ─────────────────────────────────────────────
-- AMX/ plus three or more digits and the short year stays within the 16
-- characters GST allows (CGST rule 46) up to 999999 invoices a year.
create or replace function private.invoice_number(p_date date)
returns text
language plpgsql security definer set search_path = ''
as $$
declare first_year integer; fy text; n integer;
begin
  first_year := extract(year from p_date)::integer - case when extract(month from p_date) < 4 then 1 else 0 end;
  fy := lpad((first_year % 100)::text, 2, '0') || '-' || lpad(((first_year + 1) % 100)::text, 2, '0');
  insert into public.counters as c (prefix, last_value) values ('AMX/' || fy, 1)
  on conflict (prefix) do update set last_value = c.last_value + 1
  returning c.last_value into n;
  return 'AMX/' || lpad(n::text, greatest(3, char_length(n::text)), '0') || '/' || fy;
end;
$$;

-- ── Stock IDs ────────────────────────────────────────────────────────
create or replace function private.stamp_purchase()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  d date;
  first_year integer;
  fy text;
  n integer;
begin
  if tg_op = 'INSERT' then
    d := (new.date at time zone 'Asia/Kolkata')::date;
    first_year := extract(year from d)::integer - case when extract(month from d) < 4 then 1 else 0 end;
    fy := lpad((first_year % 100)::text, 2, '0') || '-' || lpad(((first_year + 1) % 100)::text, 2, '0');
    insert into public.counters as c (prefix, last_value) values ('AMX/ST/' || fy, 1)
    on conflict (prefix) do update set last_value = c.last_value + 1
    returning c.last_value into n;
    new.id := 'AMX/ST/' || lpad(n::text, greatest(3, char_length(n::text)), '0') || '/' || fy;
    new.created_at := now();
    new.created_by := coalesce(private.my_employee_id(), new.created_by);
    new.updated_at := null;
  else
    new.id := old.id;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

-- ── Records already saved take the new numbers ───────────────────────
-- The purchase counter moves first: it frees 'AMX/yy-yy' for the invoices.
update public.counters set prefix = replace(prefix, 'AMX/', 'AMX/ST/') where prefix ~ '^AMX/\d\d-\d\d$';
update public.counters set prefix = replace(prefix, 'AMX/SI/', 'AMX/') where prefix ~ '^AMX/SI/\d\d-\d\d$';

alter table public.purchases disable trigger stamp;
alter table public.purchases disable trigger sampled_guard;
update public.purchases set id = replace(id, 'AMX/', 'AMX/ST/') where id ~ '^AMX/\d+/\d\d-\d\d$';
alter table public.purchases enable trigger sampled_guard;
alter table public.purchases enable trigger stamp;

-- samples name the stock they were taken from
alter table public.sample_issues disable trigger stamp;
alter table public.sample_issues disable trigger stock_check;
update public.sample_issues s set items = (
  select jsonb_agg(
    case when i ->> 'stockId' ~ '^AMX/\d+/\d\d-\d\d$'
      then jsonb_set(i, '{stockId}', to_jsonb(replace(i ->> 'stockId', 'AMX/', 'AMX/ST/')))
      else i end order by at)
  from jsonb_array_elements(s.items) with ordinality as x (i, at))
where exists (select 1 from jsonb_array_elements(s.items) i where i ->> 'stockId' ~ '^AMX/\d+/\d\d-\d\d$');
alter table public.sample_issues enable trigger stock_check;
alter table public.sample_issues enable trigger stamp;

-- proformas and payments follow their invoice's number (on update cascade)
alter table public.invoices disable trigger stamp;
alter table public.invoices disable trigger sync_from_invoice;
update public.invoices set id = replace(id, 'AMX/SI/', 'AMX/') where id ~ '^AMX/SI/\d+/\d\d-\d\d$';
alter table public.invoices enable trigger sync_from_invoice;
alter table public.invoices enable trigger stamp;

alter table public.receipts disable trigger stamp;
update public.receipts set id = replace(id, 'PAY-AMX/SI/', 'PAY-AMX/') where id like 'PAY-AMX/SI/%';
alter table public.receipts enable trigger stamp;

-- ── Admins can change records ────────────────────────────────────────
-- Accounts, settings, credit approvals and every delete stay with the
-- Super Admin.
create function private.can_edit()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.my_role() in ('super_admin', 'admin'), false)
$$;
revoke all on function private.can_edit() from public, anon;
grant execute on function private.can_edit() to authenticated;

do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and cmd = 'UPDATE' and tablename in
      ('agents', 'customers', 'estimates', 'invoices', 'product_categories', 'products',
       'proformas', 'purchases', 'receipts', 'sample_issues', 'vouchers')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
    execute format(
      'create policy %I on public.%I for update to authenticated '
      'using ((select private.can_edit())) with check ((select private.can_edit()))',
      'Admins edit ' || replace(p.tablename, '_', ' '), p.tablename);
  end loop;
end $$;

-- What became of a proforma (sold, UTR, credit approval) is set only by the
-- database functions, so an edit can't skip the Super Admin's approval.
revoke update on public.proformas from authenticated;
grant update (date, customer_id, bill_to, items, gst_rate, supply_type, subtotal, tax_amount, round_off, total, notes)
  on public.proformas to authenticated;
