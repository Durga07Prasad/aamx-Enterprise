-- The details a tax invoice prints beyond its goods: e-Way bill, delivery,
-- references, consignee and dispatch.
alter table public.invoices
  add column dispatch jsonb not null default '{}'::jsonb check (jsonb_typeof(dispatch) = 'object');

-- An invoice saved against a proforma on the New Sale Invoice form marks that
-- proforma as sold, so it can't be sold a second time.
create function private.link_proforma()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  ref text := nullif(new.dispatch ->> 'proforma', '');
  p public.proformas;
begin
  if tg_op = 'UPDATE' then
    if ref is not distinct from nullif(old.dispatch ->> 'proforma', '') then
      return null;
    end if;
    -- only a link made this way; one from "Convert to sales invoice" stays
    update public.proformas set invoice_id = null where invoice_id = new.id and sale_type is null;
  end if;
  if ref is null then
    return null;
  end if;
  select * into p from public.proformas where id = ref for update;
  if not found then
    raise exception 'That proforma invoice is no longer there.';
  end if;
  if p.invoice_id = new.id then
    return null;
  end if;
  if p.invoice_id is not null then
    raise exception 'Proforma % is already sales invoice %.', p.id, p.invoice_id;
  end if;
  -- a credit request is the Super Admin's to decide, not something to step around
  if p.credit_status is not null then
    raise exception 'Proforma % has a credit request. Use “Convert to sales invoice” on it.', p.id;
  end if;
  update public.proformas set invoice_id = new.id where id = p.id;
  return null;
end;
$$;

-- runs before sync_from_invoice (triggers fire in name order)
create trigger link_proforma after insert or update of dispatch on public.invoices
  for each row execute function private.link_proforma();

revoke all on function private.link_proforma() from public, anon, authenticated;
