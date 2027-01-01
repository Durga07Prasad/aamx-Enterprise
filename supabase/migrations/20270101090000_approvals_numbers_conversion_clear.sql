-- Approvals after a lost counter, automatic product and voucher numbers,
-- renaming categories, delivery details on a converted proforma, and
-- clearing all business data.

-- ── Approving an account ─────────────────────────────────────────────
-- The employee counter is set from the accounts that exist, so a counter
-- removed by hand can't make an approval reuse a number and fail.
create function private.sync_employee_counter()
returns void
language sql security definer set search_path = ''
as $$
  insert into public.counters as c (prefix, last_value)
  select 'Amx-E', coalesce(max(substring(employee_id from '^Amx-E-(\d{1,9})$')::integer), 0) from public.profiles
  on conflict (prefix) do update set last_value = greatest(c.last_value, excluded.last_value)
$$;

create or replace function public.approve_account(p_id uuid, p_role text)
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  me text := private.require_super_admin();
  acct public.profiles;
  emp text;
begin
  if p_role is null or p_role not in ('admin', 'user') then
    raise exception 'Approve as Admin or User.' using errcode = '22023';
  end if;
  acct := private.account_in(p_id, array['pending', 'rejected']);
  emp := acct.employee_id;
  if emp is null then
    perform private.sync_employee_counter();
    emp := private.next_id('Amx-E');
  end if;
  update public.profiles
  set status = 'approved', role = p_role, employee_id = emp,
      review_note = null, reviewed_at = now(), reviewed_by = me
  where id = p_id
  returning * into acct;
  return acct;
end;
$$;

select private.sync_employee_counter();

-- ── Product IDs (AMX/ID/001) and voucher numbers (V-001) ─────────────
-- Fills a number in when none is given. It runs before "stamp" (triggers
-- fire in name order) and never goes back over a number already used.
create function private.assign_number()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  series text := tg_argv[0];
  highest integer;
  n integer;
begin
  if btrim(coalesce(new.id, '')) <> '' then
    return new;
  end if;
  if tg_table_name = 'products' then
    select coalesce(max(substring(upper(id) from '^AMX/ID/(\d{1,9})$')::integer), 0) into highest from public.products;
  else
    select coalesce(max(substring(upper(id) from '^V-(\d{1,9})$')::integer), 0) into highest from public.vouchers;
  end if;
  insert into public.counters as c (prefix, last_value) values (series, highest + 1)
  on conflict (prefix) do update set last_value = greatest(c.last_value, highest) + 1
  returning c.last_value into n;
  new.id := series || lpad(n::text, greatest(3, char_length(n::text)), '0');
  return new;
end;
$$;

create trigger assign_number before insert on public.products
  for each row execute function private.assign_number('AMX/ID/');
create trigger assign_number before insert on public.vouchers
  for each row execute function private.assign_number('V-');

-- ── Renaming a category, on the category and on its products ─────────
create function public.rename_category(p_old text, p_new text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  wanted text := btrim(coalesce(p_new, ''));
begin
  if not private.can_edit() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if char_length(wanted) not between 1 and 60 then
    raise exception 'A category name has 1 to 60 characters.';
  end if;
  if exists (select 1 from public.product_categories where lower(id) = lower(wanted) and id <> p_old) then
    raise exception 'There is already a category called %.', wanted;
  end if;
  delete from public.product_categories where id = p_old;
  if not found then
    raise exception 'That category is no longer there.';
  end if;
  insert into public.product_categories (id, created_by) values (wanted, private.my_employee_id());
  update public.products set categories = array_replace(categories, p_old, wanted) where p_old = any (categories);
end;
$$;

-- ── Proforma → sale invoice with the invoice's own details ───────────
-- What was asked for is kept on the proforma while a credit sale waits.
alter table public.proformas add column sale_details jsonb;

drop function public.sell_proforma_paid(text, text);
drop function public.sell_proforma_credit(text);
drop function private.invoice_from_proforma(public.proformas);

create function private.invoice_from_proforma(p public.proformas, p_date date, p_dispatch jsonb)
returns public.invoices
language plpgsql security definer set search_path = ''
as $$
declare
  inv public.invoices;
  v_date date := coalesce(p_date, private.today());
  -- the link to the proforma is made by the caller, not by the details
  v_dispatch jsonb := coalesce(p_dispatch, '{}'::jsonb) - 'proforma';
begin
  if v_date > private.today() then
    raise exception 'The invoice date can’t be in the future.';
  end if;
  insert into public.invoices
    (id, date, customer_id, bill_to, items, gst_rate, supply_type, subtotal, tax_amount, round_off, total, notes, created_by, dispatch)
  values
    ('', v_date, p.customer_id, p.bill_to, p.items, p.gst_rate, p.supply_type, p.subtotal, p.tax_amount, p.round_off, p.total, p.notes, '', v_dispatch)
  returning * into inv;
  return inv;
end;
$$;

create function public.sell_proforma_paid(p_id text, p_utr text, p_date date default null, p_dispatch jsonb default null)
returns public.invoices
language plpgsql security definer set search_path = ''
as $$
declare p public.proformas; inv public.invoices; v_utr text := btrim(p_utr);
begin
  p := private.unsold_proforma(p_id);
  if v_utr is null or v_utr !~ '^[A-Za-z0-9]{6,30}$' then
    raise exception 'Enter the UTR number (6 to 30 letters or digits).';
  end if;
  inv := private.invoice_from_proforma(p, p_date, p_dispatch);
  insert into public.receipts (id, date, type, received_from, customer_id, amount, mode, reference, created_by, invoice_id)
  values ('PAY-' || inv.id, inv.date, 'Sale payment', inv.bill_to ->> 'companyName', inv.customer_id, inv.total, 'UPI', v_utr, '', inv.id);
  update public.proformas
  set invoice_id = inv.id, sale_type = 'payment', utr = v_utr, credit_status = null, credit_requested_by = null, sale_details = null
  where id = p.id;
  return inv;
end;
$$;

-- The Super Admin's call makes the invoice; anyone else's asks for it.
create function public.sell_proforma_credit(p_id text, p_date date default null, p_dispatch jsonb default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  p public.proformas;
  inv public.invoices;
begin
  p := private.unsold_proforma(p_id);
  if private.is_super_admin() then
    inv := private.invoice_from_proforma(
      p,
      coalesce(p_date, (p.sale_details ->> 'date')::date),
      coalesce(p_dispatch, p.sale_details -> 'dispatch'));
    update public.proformas
    set invoice_id = inv.id, sale_type = 'credit', utr = null, credit_status = null, sale_details = null
    where id = p.id;
    return inv.id;
  end if;
  if p.credit_status = 'pending' then
    raise exception 'This is already waiting for the Super Admin’s approval.';
  end if;
  update public.proformas
  set credit_status = 'pending', credit_requested_by = private.my_employee_id(),
      sale_details = jsonb_build_object('date', p_date, 'dispatch', coalesce(p_dispatch, '{}'::jsonb))
  where id = p.id;
  return null;
end;
$$;

-- ── Clear all data ───────────────────────────────────────────────────
-- Every business record goes and numbering starts again. Accounts and
-- settings (bank details, voucher access) stay. Super Admin only.
create function public.clear_all_data(p_confirm text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    raise exception 'Only the Super Admin can do this.' using errcode = '42501';
  end if;
  if p_confirm is distinct from 'DELETE ALL DATA' then
    raise exception 'Type DELETE ALL DATA to confirm.';
  end if;
  -- children first; "where true" because a delete needs a condition
  delete from public.sample_issues where true;
  delete from public.receipts where true;
  delete from public.proformas where true;
  delete from public.estimates where true;
  delete from public.invoices where true;
  delete from public.purchases where true;
  delete from public.vouchers where true;
  delete from public.products where true;
  delete from public.product_categories where true;
  delete from public.agents where true;
  delete from public.customers where true;
  delete from public.counters where prefix <> 'Amx-E';
end;
$$;

revoke all on function private.sync_employee_counter(), private.assign_number(),
  private.invoice_from_proforma(public.proformas, date, jsonb) from public, anon, authenticated;
revoke all on function public.rename_category(text, text), public.clear_all_data(text),
  public.sell_proforma_paid(text, text, date, jsonb), public.sell_proforma_credit(text, date, jsonb)
  from public, anon;
grant execute on function public.rename_category(text, text), public.clear_all_data(text),
  public.sell_proforma_paid(text, text, date, jsonb), public.sell_proforma_credit(text, date, jsonb)
  to authenticated;
