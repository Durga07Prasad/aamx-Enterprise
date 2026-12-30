-- Sale invoices are numbered by financial year: AMX/SI/001/26-27. GST allows
-- an invoice number of at most 16 characters (CGST rule 46), so the year is
-- written short, and past 999 the code shrinks to keep within the limit.

create function private.invoice_number(p_date date)
returns text
language plpgsql security definer set search_path = ''
as $$
declare first_year integer; fy text; n integer;
begin
  first_year := extract(year from p_date)::integer - case when extract(month from p_date) < 4 then 1 else 0 end;
  fy := lpad((first_year % 100)::text, 2, '0') || '-' || lpad(((first_year + 1) % 100)::text, 2, '0');
  insert into public.counters as c (prefix, last_value) values ('AMX/SI/' || fy, 1)
  on conflict (prefix) do update set last_value = c.last_value + 1
  returning c.last_value into n;
  return 'AMX/' || case when n > 999 then 'S' else 'SI' end || '/' || lpad(n::text, greatest(3, char_length(n::text)), '0') || '/' || fy;
end;
$$;

create function private.stamp_invoice()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.id := private.invoice_number(new.date);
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

revoke all on function private.invoice_number(date), private.stamp_invoice() from public, anon, authenticated;

-- a proforma and a payment follow their invoice if its number changes
alter table public.proformas drop constraint proformas_invoice_id_fkey,
  add constraint proformas_invoice_id_fkey foreign key (invoice_id) references public.invoices (id) on update cascade on delete set null;
alter table public.receipts drop constraint receipts_invoice_id_fkey,
  add constraint receipts_invoice_id_fkey foreign key (invoice_id) references public.invoices (id) on update cascade on delete cascade;

-- ── The invoices made so far take the new numbers, in the order made ──
drop trigger stamp on public.invoices;
alter table public.invoices disable trigger sync_from_invoice;
do $$
declare d record;
begin
  for d in select id, date from public.invoices where id like 'Amx-INV-%' order by created_at, id loop
    update public.invoices set id = private.invoice_number(d.date) where id = d.id;
  end loop;
end $$;
alter table public.invoices enable trigger sync_from_invoice;
create trigger stamp before insert or update on public.invoices
  for each row execute function private.stamp_invoice();
