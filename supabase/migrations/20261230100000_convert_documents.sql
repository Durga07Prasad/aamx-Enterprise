-- Quotation → proforma invoice → sale invoice, and the older quotation numbers.

-- ── Quotations made before the financial-year numbers get one ────────
alter table public.estimates disable trigger stamp;
do $$
declare d record; first_year integer; fy text; n integer;
begin
  for d in select id, date from public.estimates where id not like 'AMX/%' order by created_at, id loop
    first_year := extract(year from d.date)::integer - case when extract(month from d.date) < 4 then 1 else 0 end;
    fy := first_year::text || '-' || lpad(((first_year + 1) % 100)::text, 2, '0');
    insert into public.counters as c (prefix, last_value) values ('AMX/QO/' || fy, 1)
    on conflict (prefix) do update set last_value = c.last_value + 1
    returning c.last_value into n;
    update public.estimates set id = 'AMX/QO/' || lpad(n::text, greatest(3, char_length(n::text)), '0') || '/' || fy
    where id = d.id;
  end loop;
end $$;
alter table public.estimates enable trigger stamp;

-- ── The Super Admin can change or delete a proforma ──────────────────
grant update, delete on public.proformas to authenticated;
create policy "Super Admin edits proformas" on public.proformas
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes proformas" on public.proformas
  for delete to authenticated using ((select private.is_super_admin()));

-- ── What became of a proforma ────────────────────────────────────────
alter table public.proformas
  add column source_quotation text,
  -- set once it is sold; deleting that invoice frees the proforma again
  add column invoice_id text references public.invoices (id) on delete set null,
  add column sale_type text check (sale_type in ('payment', 'credit')),
  add column utr text,
  add column credit_status text check (credit_status in ('pending', 'rejected')),
  add column credit_requested_by text;
create index proformas_invoice_id_idx on public.proformas (invoice_id);

-- the payment recorded with a paid sale goes when its invoice goes
alter table public.receipts add column invoice_id text references public.invoices (id) on delete cascade;
create index receipts_invoice_id_idx on public.receipts (invoice_id);

create function private.today()
returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- ── Quotation → proforma invoice (the quotation is removed) ──────────
create function public.convert_estimate(p_id text)
returns public.proformas
language plpgsql security definer set search_path = ''
as $$
declare e public.estimates; p public.proformas;
begin
  if not private.is_staff() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  select * into e from public.estimates where id = p_id for update;
  if not found then
    raise exception 'That quotation is no longer there.';
  end if;
  insert into public.proformas
    (id, date, customer_id, bill_to, items, gst_rate, supply_type, subtotal, tax_amount, round_off, total, notes, created_by, source_quotation)
  values
    ('', private.today(), e.customer_id, e.bill_to, e.items, e.gst_rate, e.supply_type, e.subtotal, e.tax_amount, e.round_off, e.total, e.notes, '', e.id)
  returning * into p;
  delete from public.estimates where id = e.id;
  return p;
end;
$$;

-- ── Proforma → sale invoice (the proforma stays) ─────────────────────
create function private.invoice_from_proforma(p public.proformas)
returns public.invoices
language plpgsql security definer set search_path = ''
as $$
declare inv public.invoices;
begin
  insert into public.invoices
    (id, date, customer_id, bill_to, items, gst_rate, supply_type, subtotal, tax_amount, round_off, total, notes, created_by)
  values
    ('', private.today(), p.customer_id, p.bill_to, p.items, p.gst_rate, p.supply_type, p.subtotal, p.tax_amount, p.round_off, p.total, p.notes, '')
  returning * into inv;
  return inv;
end;
$$;

-- locks the proforma, so it can't be sold twice
create function private.unsold_proforma(p_id text)
returns public.proformas
language plpgsql security definer set search_path = ''
as $$
declare p public.proformas;
begin
  if not private.is_staff() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  select * into p from public.proformas where id = p_id for update;
  if not found then
    raise exception 'That proforma invoice is no longer there.';
  end if;
  if p.invoice_id is not null then
    raise exception 'This proforma is already sales invoice %.', p.invoice_id;
  end if;
  return p;
end;
$$;

-- Paid: the invoice, and the money received against its UTR number.
create function public.sell_proforma_paid(p_id text, p_utr text)
returns public.invoices
language plpgsql security definer set search_path = ''
as $$
declare p public.proformas; inv public.invoices; v_utr text := btrim(p_utr);
begin
  p := private.unsold_proforma(p_id);
  if v_utr is null or v_utr !~ '^[A-Za-z0-9]{6,30}$' then
    raise exception 'Enter the UTR number (6 to 30 letters or digits).';
  end if;
  inv := private.invoice_from_proforma(p);
  insert into public.receipts (id, date, type, received_from, customer_id, amount, mode, reference, created_by, invoice_id)
  values ('PAY-' || inv.id, inv.date, 'Sale payment', inv.bill_to ->> 'companyName', inv.customer_id, inv.total, 'UPI', v_utr, '', inv.id);
  update public.proformas
  set invoice_id = inv.id, sale_type = 'payment', utr = v_utr, credit_status = null, credit_requested_by = null
  where id = p.id;
  return inv;
end;
$$;

-- Credit: the Super Admin's call makes the invoice; anyone else's asks for it.
-- Returns the invoice number, or null while it waits for approval.
create function public.sell_proforma_credit(p_id text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare p public.proformas; inv public.invoices;
begin
  p := private.unsold_proforma(p_id);
  if private.is_super_admin() then
    inv := private.invoice_from_proforma(p);
    update public.proformas set invoice_id = inv.id, sale_type = 'credit', utr = null, credit_status = null
    where id = p.id;
    return inv.id;
  end if;
  if p.credit_status = 'pending' then
    raise exception 'This is already waiting for the Super Admin’s approval.';
  end if;
  update public.proformas set credit_status = 'pending', credit_requested_by = private.my_employee_id()
  where id = p.id;
  return null;
end;
$$;

create function public.reject_proforma_credit(p_id text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    raise exception 'Only the Super Admin can do this.' using errcode = '42501';
  end if;
  update public.proformas set credit_status = 'rejected' where id = p_id and credit_status = 'pending';
  if not found then
    raise exception 'That request is no longer waiting.';
  end if;
end;
$$;

-- ── A change to a sale invoice follows through ───────────────────────
create function private.sync_from_invoice()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.proformas
  set customer_id = new.customer_id, bill_to = new.bill_to, items = new.items, gst_rate = new.gst_rate,
      supply_type = new.supply_type, subtotal = new.subtotal, tax_amount = new.tax_amount,
      round_off = new.round_off, total = new.total, notes = new.notes
  where invoice_id = new.id;
  -- the amount stays what was actually received
  update public.receipts set customer_id = new.customer_id, received_from = new.bill_to ->> 'companyName'
  where invoice_id = new.id;
  return null;
end;
$$;
create trigger sync_from_invoice after update on public.invoices
  for each row execute function private.sync_from_invoice();

revoke all on function private.today(), private.invoice_from_proforma(public.proformas),
  private.unsold_proforma(text), private.sync_from_invoice() from public, anon, authenticated;
revoke all on function public.convert_estimate(text), public.sell_proforma_paid(text, text),
  public.sell_proforma_credit(text), public.reject_proforma_credit(text) from public, anon;
grant execute on function public.convert_estimate(text), public.sell_proforma_paid(text, text),
  public.sell_proforma_credit(text), public.reject_proforma_credit(text) to authenticated;
