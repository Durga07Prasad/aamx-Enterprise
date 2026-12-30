-- Sales Management: the Super Admin can change or delete a sale invoice.
-- (The customer ledger and stock are worked out from invoices, so they follow.)

grant update, delete on public.invoices to authenticated;

create policy "Super Admin edits invoices" on public.invoices
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes invoices" on public.invoices
  for delete to authenticated using ((select private.is_super_admin()));
