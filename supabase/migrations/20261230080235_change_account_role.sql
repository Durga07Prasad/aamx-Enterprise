-- The Super Admin can switch an approved account between Admin and User.

create function public.set_account_role(p_id uuid, p_role text)
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  me text := private.require_super_admin();
  acct public.profiles;
begin
  if p_role is null or p_role not in ('admin', 'user') then
    raise exception 'Choose Admin or User.' using errcode = '22023';
  end if;
  acct := private.account_in(p_id, array['approved']);
  if acct.role = 'super_admin' then
    raise exception 'A Super Admin account can’t be changed here.' using errcode = '42501';
  end if;
  update public.profiles
  set role = p_role, reviewed_at = now(), reviewed_by = me
  where id = p_id
  returning * into acct;
  return acct;
end;
$$;

revoke all on function public.set_account_role(uuid, text) from public, anon;
grant execute on function public.set_account_role(uuid, text) to authenticated;
