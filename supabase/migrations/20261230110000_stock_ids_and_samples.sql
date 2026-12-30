-- Purchases number themselves as stock IDs (AMX/001/26-27), and samples are
-- issued from those stock IDs.

-- ── Stock IDs: one series per financial year (April to March) ────────
create function private.stamp_purchase()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  d date;
  first_year integer;
  fy text;
  n integer;
begin
  if tg_op = 'INSERT' then
    d := (new.date at time zone 'Asia/Kolkata')::date;
    first_year := extract(year from d)::integer - case when extract(month from d) < 4 then 1 else 0 end;
    fy := lpad((first_year % 100)::text, 2, '0') || '-' || lpad(((first_year + 1) % 100)::text, 2, '0');
    insert into public.counters as c (prefix, last_value) values ('AMX/' || fy, 1)
    on conflict (prefix) do update set last_value = c.last_value + 1
    returning c.last_value into n;
    new.id := 'AMX/' || lpad(n::text, greatest(3, char_length(n::text)), '0') || '/' || fy;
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
drop trigger stamp on public.purchases;
create trigger stamp before insert or update on public.purchases
  for each row execute function private.stamp_purchase();

-- ── Sample issues: several products to one customer ──────────────────
create table public.sample_issues (
  id text primary key,
  date date not null,
  -- set when the name is a saved customer
  customer_id text references public.customers (id) on update cascade on delete restrict,
  customer_name text not null check (btrim(customer_name) <> ''),
  issued_by text not null check (btrim(issued_by) <> ''),
  -- [{ key, stockId, productId, productName, qty, unit }]
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0),
  created_at timestamptz not null default now(),
  created_by text not null,
  updated_at timestamptz
);
create index sample_issues_customer_id_idx on public.sample_issues (customer_id);
create trigger stamp before insert or update on public.sample_issues
  for each row execute function private.stamp_record('Amx-SI');

-- every line must be a product of that stock, and not more than it brought in
create function private.check_sample()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare line record; bought numeric; used numeric;
begin
  for line in
    select i ->> 'stockId' as stock_id, i ->> 'productId' as product_id, i ->> 'unit' as unit, max(i ->> 'productName') as name,
           sum((i ->> 'qty')::numeric) as qty, min(coalesce((i ->> 'qty')::numeric, 0)) as least
    from jsonb_array_elements(new.items) i group by 1, 2, 3
  loop
    perform 1 from public.purchases where id = line.stock_id for update;
    select coalesce(sum((p ->> 'qty')::numeric), 0) into bought
    from public.purchases pu, jsonb_array_elements(pu.items) p
    where pu.id = line.stock_id and p ->> 'productId' = line.product_id and p ->> 'unit' = line.unit;
    if bought = 0 then
      raise exception 'Stock % has no %.', line.stock_id, line.name;
    end if;
    if line.least <= 0 then
      raise exception 'Enter a quantity above zero.';
    end if;
    select coalesce(sum((x ->> 'qty')::numeric), 0) into used
    from public.sample_issues s, jsonb_array_elements(s.items) x
    where s.id <> new.id and x ->> 'stockId' = line.stock_id and x ->> 'productId' = line.product_id and x ->> 'unit' = line.unit;
    if used + line.qty > bought then
      raise exception 'Only % % of % is left to sample from stock %.', bought - used, line.unit, line.name, line.stock_id;
    end if;
  end loop;
  return new;
end;
$$;
-- named to run after "stamp", which gives a new record its number
create trigger stock_check before insert or update on public.sample_issues
  for each row execute function private.check_sample();

-- a purchase can't be deleted, or cut below what was sampled from it
create function private.guard_sampled_purchase()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.sample_issues s, jsonb_array_elements(s.items) x where x ->> 'stockId' = old.id) then
      raise exception 'Samples were issued from stock %, so it can’t be deleted.', old.id;
    end if;
    return old;
  end if;
  if exists (
    select 1
    from (select x ->> 'productId' as product_id, x ->> 'unit' as unit, sum((x ->> 'qty')::numeric) as qty
          from public.sample_issues s, jsonb_array_elements(s.items) x
          where x ->> 'stockId' = new.id group by 1, 2) u
    where u.qty > coalesce((select sum((p ->> 'qty')::numeric) from jsonb_array_elements(new.items) p
                            where p ->> 'productId' = u.product_id and p ->> 'unit' = u.unit), 0)
  ) then
    raise exception 'Samples were already issued from this stock. Keep at least that much of each sampled product.';
  end if;
  return new;
end;
$$;
create trigger sampled_guard before update or delete on public.purchases
  for each row execute function private.guard_sampled_purchase();

alter table public.sample_issues enable row level security;
create policy "Staff read sample issues" on public.sample_issues
  for select to authenticated using ((select private.is_staff()));
create policy "Staff add sample issues" on public.sample_issues
  for insert to authenticated with check ((select private.is_staff()));
create policy "Super Admin edits sample issues" on public.sample_issues
  for update to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super Admin deletes sample issues" on public.sample_issues
  for delete to authenticated using ((select private.is_super_admin()));
revoke all on public.sample_issues from anon, authenticated;
grant select, insert, update, delete on public.sample_issues to authenticated;

revoke all on function private.stamp_purchase(), private.check_sample(), private.guard_sampled_purchase()
  from public, anon, authenticated;

alter publication supabase_realtime add table public.sample_issues;
