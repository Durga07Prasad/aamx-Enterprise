-- AamX Enterprises workspace
--
-- Accounts (linked to Supabase Auth, with the approval flow), business
-- records, record numbering, settings and the private "bills" bucket.
-- Every table has row level security. The rules mirror the README:
--
--   anyone signed in and approved ... reads everything, adds new entries
--   Admin and Super Admin ........... edit and delete customers
--   Super Admin ..................... approves accounts, changes settings
--   voucher edit / delete ........... Super Admin, plus the employees the
--                                     Super Admin lists in voucher settings
--
-- Pending, rejected and disabled accounts can read only their own profile.

-- ════════════════════════════════════════════════════════════════════
--  Helper schema: not exposed by the Data API
-- ════════════════════════════════════════════════════════════════════

create schema if not exists private;
grant usage on schema private to authenticated;

-- ════════════════════════════════════════════════════════════════════
--  Accounts
-- ════════════════════════════════════════════════════════════════════

-- register ─▶ pending ─┬─ approve ─▶ approved ◀─ restore ─┐
--                      │                 └── disable ─▶ disabled
--                      └─ reject ──▶ rejected ── approve ─▶ approved
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- issued on approval ("Amx-E-004"); null while pending or rejected
  employee_id text unique,
  name text not null check (char_length(name) between 1 and 120),
  email text not null,
  mobile text not null default '' check (char_length(mobile) <= 30),
  role text not null check (role in ('super_admin', 'admin', 'user')),
  requested_role text not null check (requested_role in ('super_admin', 'admin', 'user')),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'disabled')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  -- employee id of the Super Admin who made the last decision
  reviewed_by text,
  -- rejection reason, shown to the applicant at sign-in
  review_note text check (char_length(review_note) <= 500)
);

alter table public.profiles enable row level security;

-- ── Who is asking? (used by every policy) ───────────────────────────

create function private.my_role()
returns text
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = (select auth.uid()) and p.status = 'approved'
$$;

create function private.my_employee_id()
returns text
language sql stable security definer set search_path = ''
as $$
  select p.employee_id from public.profiles p
  where p.id = (select auth.uid()) and p.status = 'approved'
$$;

-- approved staff of any role
create function private.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.my_role() is not null, false) $$;

-- Admin or Super Admin
create function private.is_manager()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.my_role() in ('admin', 'super_admin'), false) $$;

create function private.is_super_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.my_role() = 'super_admin', false) $$;

create policy "Own profile, or every profile for the Super Admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_super_admin()));

-- No insert / update / delete policies: profiles change only through the
-- sign-up trigger and the account functions below.

-- ── Sign-up creates a pending profile ───────────────────────────────

create function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wanted text := meta ->> 'requested_role';
  full_name text := left(btrim(coalesce(meta ->> 'name', '')), 120);
begin
  -- Super Admin accounts can't be requested
  if wanted is null or wanted not in ('admin', 'user') then
    wanted := 'user';
  end if;
  if full_name = '' then
    full_name := split_part(coalesce(new.email, 'member'), '@', 1);
  end if;
  insert into public.profiles (id, email, name, mobile, role, requested_role)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    full_name,
    left(btrim(coalesce(meta ->> 'mobile', '')), 30),
    wanted,
    wanted
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.sync_profile_email()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles set email = lower(coalesce(new.email, '')) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.sync_profile_email();

-- ════════════════════════════════════════════════════════════════════
--  Record numbers (Amx-C-001, Amx-INV-001, Amx-E-001, …)
-- ════════════════════════════════════════════════════════════════════

-- One row per prefix. Numbers are issued inside the insert's transaction,
-- so a failed save gives its number back and invoices stay unbroken. A
-- deleted record's number is never reused.
create table public.counters (
  prefix text primary key,
  last_value integer not null default 0 check (last_value >= 0)
);

alter table public.counters enable row level security;

create policy "Staff read counters"
  on public.counters for select to authenticated
  using ((select private.is_staff()));

create function private.next_id(p_prefix text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  n integer;
begin
  insert into public.counters as c (prefix, last_value) values (p_prefix, 1)
  on conflict (prefix) do update set last_value = c.last_value + 1
  returning c.last_value into n;
  return p_prefix || '-' || lpad(n::text, greatest(3, char_length(n::text)), '0');
end;
$$;

-- Fills id, created_at and created_by on insert (callers can't choose
-- them), and keeps them fixed on update. With an argument, the id is the
-- next number for that prefix; without one, the caller's id is kept
-- (voucher numbers are typed by hand).
create function private.stamp_record()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if tg_nargs > 0 then
      new.id := private.next_id(tg_argv[0]);
    else
      new.id := btrim(new.id);
      if new.id is null or new.id = '' then
        raise exception 'Enter a number for this record.' using errcode = '23502';
      end if;
    end if;
    new.created_at := now();
    -- migrations have no signed-in user and keep the given value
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

-- ════════════════════════════════════════════════════════════════════
--  Business records
-- ════════════════════════════════════════════════════════════════════

create table public.customers (
  id text primary key,
  company_name text not null,
  name text not null,
  mobile text not null,
  email text not null default '',
  billing_address text not null default '',
  gst_number text not null default '',
  credit_limit numeric not null default 0,
  guarantor_type text not null
    check (guarantor_type in ('Company', 'Company staff', 'Other customer')),
  -- staff name, or the guarantor customer's id, depending on the type
  guarantor_ref text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);

create table public.agents (
  id text primary key,
  factory_name text not null,
  name text not null,
  mobile text not null,
  email text not null default '',
  factory_address text not null default '',
  gst_number text not null default '',
  bank_details text not null default '',
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);

create table public.products (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);

create table public.purchases (
  id text primary key,
  date timestamptz not null,
  agent_id text not null references public.agents (id) on update cascade on delete restrict,
  factory_name text not null,
  batch_code text not null default '',
  gst text not null default '',
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  total_amount numeric not null,
  amount_paid numeric not null,
  payment_status text not null check (payment_status in ('Paid', 'Partial', 'Credit')),
  balance_payable numeric not null,
  -- path of the supplier bill photo in the "bills" bucket
  invoice_image text,
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);

create index purchases_agent_id_idx on public.purchases (agent_id);

create table public.vouchers (
  -- the voucher number, typed by hand
  id text primary key,
  date date not null,
  type text not null check (type in (
    'Payment to factories',
    'Transportation charges',
    'Rent',
    'Electricity',
    'Salary',
    'Staff internal expenses',
    'Other business expenses'
  )),
  -- who was paid, as shown (factory name, purchase id or free text)
  paid_to text not null,
  -- linked record: agent id for factories, purchase id for transport
  ref_id text,
  particulars text,
  amount numeric not null,
  mode text not null check (mode in ('Cash', 'UPI', 'Bank')),
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);

-- voucher numbers are unique regardless of case
create unique index vouchers_number_key on public.vouchers (lower(id));

create table public.invoices (
  id text primary key,
  date date not null,
  customer_id text not null references public.customers (id) on update cascade on delete restrict,
  -- the customer's details as they were when the invoice was made
  bill_to jsonb not null check (jsonb_typeof(bill_to) = 'object'),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  gst_rate smallint not null check (gst_rate in (0, 5, 12, 18, 28)),
  supply_type text not null check (supply_type in ('intra', 'inter')),
  subtotal numeric not null,
  tax_amount numeric not null,
  round_off numeric not null,
  total numeric not null,
  notes text,
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);

create index invoices_customer_id_idx on public.invoices (customer_id);

create trigger stamp before insert or update on public.customers
  for each row execute function private.stamp_record('Amx-C');
create trigger stamp before insert or update on public.agents
  for each row execute function private.stamp_record('Amx-A');
create trigger stamp before insert or update on public.products
  for each row execute function private.stamp_record('Amx-PR');
create trigger stamp before insert or update on public.purchases
  for each row execute function private.stamp_record('Amx-P');
create trigger stamp before insert or update on public.vouchers
  for each row execute function private.stamp_record();
create trigger stamp before insert or update on public.invoices
  for each row execute function private.stamp_record('Amx-INV');

alter table public.customers enable row level security;
alter table public.agents enable row level security;
alter table public.products enable row level security;
alter table public.purchases enable row level security;
alter table public.vouchers enable row level security;
alter table public.invoices enable row level security;

-- ── Read and add: every approved member ─────────────────────────────

create policy "Staff read customers" on public.customers
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add customers" on public.customers
  for insert to authenticated with check ((select private.is_staff()));

create policy "Staff read agents" on public.agents
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add agents" on public.agents
  for insert to authenticated with check ((select private.is_staff()));

create policy "Staff read products" on public.products
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add products" on public.products
  for insert to authenticated with check ((select private.is_staff()));

create policy "Staff read purchases" on public.purchases
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add purchases" on public.purchases
  for insert to authenticated with check ((select private.is_staff()));

create policy "Staff read vouchers" on public.vouchers
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add vouchers" on public.vouchers
  for insert to authenticated with check ((select private.is_staff()));

create policy "Staff read invoices" on public.invoices
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add invoices" on public.invoices
  for insert to authenticated with check ((select private.is_staff()));

-- ── Change and remove ───────────────────────────────────────────────

-- Customer Database: Admin and Super Admin
create policy "Managers edit customers" on public.customers
  for update to authenticated
  using ((select private.is_manager())) with check ((select private.is_manager()));
create policy "Managers delete customers" on public.customers
  for delete to authenticated using ((select private.is_manager()));

-- Agents, products and purchases have no edit screens yet: Super Admin only
create policy "Super Admin edits agents" on public.agents
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes agents" on public.agents
  for delete to authenticated using ((select private.is_super_admin()));

create policy "Super Admin edits products" on public.products
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes products" on public.products
  for delete to authenticated using ((select private.is_super_admin()));

create policy "Super Admin edits purchases" on public.purchases
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes purchases" on public.purchases
  for delete to authenticated using ((select private.is_super_admin()));

-- Invoices are never edited or deleted: GST invoices need an unbroken serial.

-- ════════════════════════════════════════════════════════════════════
--  Settings
-- ════════════════════════════════════════════════════════════════════

create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.settings enable row level security;

create function private.stamp_setting()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := private.my_employee_id();
  return new;
end;
$$;

create trigger stamp before insert or update on public.settings
  for each row execute function private.stamp_setting();

create policy "Staff read settings" on public.settings
  for select to authenticated using ((select private.is_staff()));
create policy "Super Admin adds settings" on public.settings
  for insert to authenticated with check ((select private.is_super_admin()));
create policy "Super Admin changes settings" on public.settings
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

-- Only the Super Admin edits or deletes vouchers until they grant others
-- access in Voucher Management → Voucher settings.
insert into public.settings (key, value)
values ('voucher-settings', '{"editAccess": [], "deleteAccess": []}'::jsonb);

-- p_right: 'editAccess' or 'deleteAccess'
create function private.can_change_vouchers(p_right text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_super_admin() or coalesce((
    select (s.value -> p_right) ? private.my_employee_id()
    from public.settings s
    where s.key = 'voucher-settings'
  ), false)
$$;

create policy "Allowed staff edit vouchers" on public.vouchers
  for update to authenticated
  using ((select private.can_change_vouchers('editAccess')))
  with check ((select private.can_change_vouchers('editAccess')));
create policy "Allowed staff delete vouchers" on public.vouchers
  for delete to authenticated
  using ((select private.can_change_vouchers('deleteAccess')));

-- ════════════════════════════════════════════════════════════════════
--  Account functions (called from the app)
-- ════════════════════════════════════════════════════════════════════

create function public.update_my_profile(p_name text, p_mobile text)
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  result public.profiles;
begin
  if not private.is_staff() then
    raise exception 'Sign in again to update your profile.' using errcode = '42501';
  end if;
  if btrim(coalesce(p_name, '')) = '' then
    raise exception 'Enter your name.' using errcode = '22023';
  end if;
  update public.profiles
  set name = left(btrim(p_name), 120), mobile = left(btrim(coalesce(p_mobile, '')), 30)
  where id = (select auth.uid())
  returning * into result;
  return result;
end;
$$;

-- Names and roles of approved staff, for "recorded by" and staff pickers.
-- (Emails and mobiles stay private to each person and the Super Admin.)
create function public.list_staff()
returns table (employee_id text, name text, role text)
language sql stable security definer set search_path = ''
as $$
  select p.employee_id, p.name, p.role
  from public.profiles p
  where private.is_staff() and p.status = 'approved' and p.employee_id is not null
  order by p.employee_id
$$;

create function private.require_super_admin()
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  me text;
begin
  select p.employee_id into me from public.profiles p
  where p.id = (select auth.uid()) and p.status = 'approved' and p.role = 'super_admin';
  if me is null then
    raise exception 'Only the Super Admin can manage accounts.' using errcode = '42501';
  end if;
  return me;
end;
$$;

-- Locks the account and checks it is still in one of the allowed states.
create function private.account_in(p_id uuid, p_allowed text[])
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  acct public.profiles;
begin
  select * into acct from public.profiles where id = p_id for update;
  if not found then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;
  if not (acct.status = any (p_allowed)) then
    raise exception 'This account has changed since you opened it. Refresh and try again.'
      using errcode = '55000';
  end if;
  return acct;
end;
$$;

-- pending | rejected → approved, with the final role. Issues an employee id.
create function public.approve_account(p_id uuid, p_role text)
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

-- pending → rejected. The reason is shown to the applicant at sign-in.
create function public.reject_account(p_id uuid, p_reason text)
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  me text := private.require_super_admin();
  acct public.profiles;
begin
  acct := private.account_in(p_id, array['pending']);
  update public.profiles
  set status = 'rejected', review_note = nullif(left(btrim(coalesce(p_reason, '')), 500), ''),
      reviewed_at = now(), reviewed_by = me
  where id = p_id
  returning * into acct;
  return acct;
end;
$$;

-- approved → disabled. Their data access stops at once and their
-- sessions are ended; their records stay.
create function public.disable_account(p_id uuid)
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  me text := private.require_super_admin();
  acct public.profiles;
begin
  acct := private.account_in(p_id, array['approved']);
  if acct.id = (select auth.uid()) then
    raise exception 'You can’t disable your own account.' using errcode = '42501';
  end if;
  if acct.role = 'super_admin' then
    raise exception 'Super Admin accounts can’t be disabled here.' using errcode = '42501';
  end if;
  update public.profiles
  set status = 'disabled', reviewed_at = now(), reviewed_by = me
  where id = p_id
  returning * into acct;
  begin
    delete from auth.sessions where user_id = p_id;
  exception when insufficient_privilege then
    -- the policies above already block every request they make
    null;
  end;
  return acct;
end;
$$;

-- disabled → approved
create function public.restore_account(p_id uuid)
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  me text := private.require_super_admin();
  acct public.profiles;
begin
  acct := private.account_in(p_id, array['disabled']);
  update public.profiles
  set status = 'approved', reviewed_at = now(), reviewed_by = me
  where id = p_id
  returning * into acct;
  return acct;
end;
$$;

-- Removes a pending or rejected request for good (the email can register again).
create function public.delete_request(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_super_admin();
  perform private.account_in(p_id, array['pending', 'rejected']);
  delete from auth.users where id = p_id;
end;
$$;

-- Run by hand (SQL editor or CLI) to make the first Super Admin after they
-- have used "Request access":  select private.promote_super_admin('you@example.com');
create function private.promote_super_admin(p_email text)
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  acct public.profiles;
  emp text;
begin
  select * into acct from public.profiles where email = lower(btrim(p_email)) for update;
  if not found then
    raise exception 'No account uses %. Request access on the sign-in page first.', p_email;
  end if;
  emp := acct.employee_id;
  if emp is null then
    emp := private.next_id('Amx-E');
  end if;
  update public.profiles
  set role = 'super_admin', requested_role = 'super_admin', status = 'approved',
      employee_id = emp, review_note = null, reviewed_at = now()
  where id = acct.id
  returning * into acct;
  return acct;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
--  Bill photos (private bucket)
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bills', 'bills', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Staff upload bill photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bills' and (select private.is_staff()));
create policy "Staff view bill photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'bills' and (select private.is_staff()));
create policy "Super Admin removes bill photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'bills' and (select private.is_super_admin()));

-- ════════════════════════════════════════════════════════════════════
--  Privileges
-- ════════════════════════════════════════════════════════════════════

-- Signed-out visitors get nothing; signed-in users get only what the
-- policies above allow.
revoke all on public.profiles, public.counters, public.settings, public.customers,
  public.agents, public.products, public.purchases, public.vouchers, public.invoices
  from anon, authenticated;

grant select on public.profiles, public.counters to authenticated;
grant select, insert, update on public.settings to authenticated;
grant select, insert, update, delete on public.customers, public.agents, public.products,
  public.purchases, public.vouchers to authenticated;
grant select, insert on public.invoices to authenticated;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_role(), private.my_employee_id(), private.is_staff(),
  private.is_manager(), private.is_super_admin(), private.can_change_vouchers(text)
  to authenticated;

revoke all on function public.update_my_profile(text, text), public.list_staff(),
  public.approve_account(uuid, text), public.reject_account(uuid, text),
  public.disable_account(uuid), public.restore_account(uuid), public.delete_request(uuid)
  from public, anon;
grant execute on function public.update_my_profile(text, text), public.list_staff(),
  public.approve_account(uuid, text), public.reject_account(uuid, text),
  public.disable_account(uuid), public.restore_account(uuid), public.delete_request(uuid)
  to authenticated;

-- ════════════════════════════════════════════════════════════════════
--  Live updates
-- ════════════════════════════════════════════════════════════════════

alter publication supabase_realtime add table public.profiles, public.counters,
  public.settings, public.customers, public.agents, public.products, public.purchases,
  public.vouchers, public.invoices;

-- ════════════════════════════════════════════════════════════════════
--  Starting data: the product catalogue (the New Products module is pending)
-- ════════════════════════════════════════════════════════════════════

insert into public.products (name, created_by) values ('Alphonso Mango Pulp', 'Amx-E-001');
insert into public.products (name, created_by) values ('Totapuri Mango Pulp', 'Amx-E-001');
insert into public.products (name, created_by) values ('Kesar Mango Pulp', 'Amx-E-001');
insert into public.products (name, created_by) values ('Banganapalli Mango Pulp', 'Amx-E-001');
insert into public.products (name, created_by) values ('Mixed Fruit Concentrate', 'Amx-E-001');
insert into public.products (name, created_by) values ('Pineapple Crush', 'Amx-E-001');
insert into public.products (name, created_by) values ('Mango Juice 200 ml Tetra', 'Amx-E-001');
