-- Who is signed in now, the item form (typed product ID, HSN, categories),
-- any GST percentage on a sale, and estimates and proforma invoices.

-- ── Active / Inactive ────────────────────────────────────────────────
-- The app reports in while someone is signed in, and clears this on log out.
alter table public.profiles add column last_seen_at timestamptz;

-- Records the caller only. Returns the server's clock, which the app uses
-- to judge how old another person's last report is.
create function public.set_presence(p_online boolean)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles
  set last_seen_at = case when p_online then now() end
  where id = (select auth.uid()) and status = 'approved';
  return now();
end;
$$;

revoke all on function public.set_presence(boolean) from public, anon;
grant execute on function public.set_presence(boolean) to authenticated;

-- ── Items: the person types the product ID ───────────────────────────
alter table public.products
  add column hsn text not null default '',
  add column categories text[] not null default '{}';

drop trigger stamp on public.products;
create trigger stamp before insert or update on public.products
  for each row execute function private.stamp_record();
create unique index products_number_key on public.products (lower(id));

-- The category's name is its id.
create table public.product_categories (
  id text primary key check (char_length(id) between 1 and 60),
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);
create unique index product_categories_name_key on public.product_categories (lower(id));
create trigger stamp before insert or update on public.product_categories
  for each row execute function private.stamp_record();

alter table public.product_categories enable row level security;
create policy "Staff read categories" on public.product_categories
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add categories" on public.product_categories
  for insert to authenticated with check ((select private.is_staff()));
create policy "Super Admin edits categories" on public.product_categories
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes categories" on public.product_categories
  for delete to authenticated using ((select private.is_super_admin()));
revoke all on public.product_categories from anon, authenticated;
grant select, insert, update, delete on public.product_categories to authenticated;

insert into public.product_categories (id, created_by) values
  ('Frozen Fruit', 'Amx-E-001'),
  ('Pulp', 'Amx-E-001');

-- ── GST: each product line carries its own typed percentage ──────────
-- gst_rate stays as the single rate of a document, empty when lines differ.
alter table public.invoices drop constraint invoices_gst_rate_check;
alter table public.invoices
  alter column gst_rate type numeric(5, 2),
  alter column gst_rate drop not null,
  add constraint invoices_gst_rate_check check (gst_rate between 0 and 100);

-- ── Estimates and proforma invoices ──────────────────────────────────
-- Same shape as an invoice, with their own numbers. Neither is posted to
-- the customer ledger.
create table public.estimates (like public.invoices including defaults including constraints including indexes);
create table public.proformas (like public.invoices including defaults including constraints including indexes);

alter table public.estimates add constraint estimates_customer_id_fkey
  foreign key (customer_id) references public.customers (id) on update cascade on delete restrict;
alter table public.proformas add constraint proformas_customer_id_fkey
  foreign key (customer_id) references public.customers (id) on update cascade on delete restrict;

create trigger stamp before insert or update on public.estimates
  for each row execute function private.stamp_record('Amx-EST');
create trigger stamp before insert or update on public.proformas
  for each row execute function private.stamp_record('Amx-PI');

alter table public.estimates enable row level security;
alter table public.proformas enable row level security;
create policy "Staff read estimates" on public.estimates
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add estimates" on public.estimates
  for insert to authenticated with check ((select private.is_staff()));
create policy "Staff read proformas" on public.proformas
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add proformas" on public.proformas
  for insert to authenticated with check ((select private.is_staff()));
revoke all on public.estimates, public.proformas from anon, authenticated;
grant select, insert on public.estimates, public.proformas to authenticated;

alter publication supabase_realtime add table public.product_categories, public.estimates, public.proformas;
