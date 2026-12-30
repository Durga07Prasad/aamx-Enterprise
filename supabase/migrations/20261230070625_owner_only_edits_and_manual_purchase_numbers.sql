-- Only the Super Admin edits or deletes records, and purchase numbers are
-- typed by hand (like voucher numbers) instead of being issued as Amx-P-001.

-- ── Customers: was Admin and Super Admin ─────────────────────────────
drop policy "Managers edit customers" on public.customers;
drop policy "Managers delete customers" on public.customers;
create policy "Super Admin edits customers" on public.customers
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes customers" on public.customers
  for delete to authenticated using ((select private.is_super_admin()));

-- ── Vouchers: was Super Admin plus the listed employees ──────────────
drop policy "Allowed staff edit vouchers" on public.vouchers;
drop policy "Allowed staff delete vouchers" on public.vouchers;
create policy "Super Admin edits vouchers" on public.vouchers
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes vouchers" on public.vouchers
  for delete to authenticated using ((select private.is_super_admin()));
drop function private.can_change_vouchers(text);

-- ── Purchases: number entered by the person, unique ignoring case ────
drop trigger stamp on public.purchases;
create trigger stamp before insert or update on public.purchases
  for each row execute function private.stamp_record();
create unique index purchases_number_key on public.purchases (lower(id));
