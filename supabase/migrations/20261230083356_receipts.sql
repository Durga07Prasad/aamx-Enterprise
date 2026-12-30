-- Receipts: money received. Numbers are typed by hand, like vouchers.

create table public.receipts (
  id text primary key,
  date date not null,
  type text not null check (char_length(type) between 1 and 80),
  received_from text not null check (received_from <> ''),
  -- set when the payer is a saved customer; the receipt is then a ledger credit
  customer_id text references public.customers (id) on update cascade on delete restrict,
  amount numeric not null check (amount > 0),
  mode text not null check (mode in ('Cash', 'UPI', 'Bank')),
  -- Bank: reference number. UPI: UTR number. Cash: who took the cash.
  reference text not null check (reference <> ''),
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);

create unique index receipts_number_key on public.receipts (lower(id));
create index receipts_customer_id_idx on public.receipts (customer_id);
create trigger stamp before insert or update on public.receipts
  for each row execute function private.stamp_record();

alter table public.receipts enable row level security;
create policy "Staff read receipts" on public.receipts
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add receipts" on public.receipts
  for insert to authenticated with check ((select private.is_staff()));
create policy "Super Admin edits receipts" on public.receipts
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes receipts" on public.receipts
  for delete to authenticated using ((select private.is_super_admin()));
revoke all on public.receipts from anon, authenticated;
grant select, insert, update, delete on public.receipts to authenticated;

alter publication supabase_realtime add table public.receipts;
