-- The Super Admin can change or delete an estimate / quotation.

grant update, delete on public.estimates to authenticated;

create policy "Super Admin edits estimates" on public.estimates
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes estimates" on public.estimates
  for delete to authenticated using ((select private.is_super_admin()));
