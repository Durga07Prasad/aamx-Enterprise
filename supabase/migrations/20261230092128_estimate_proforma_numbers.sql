-- Estimates and proforma invoices are numbered by financial year (April to
-- March) of their date: AMX/QO/001/2026-27 and AMX/PI/001/2026-27. Each
-- series restarts at 001 every year. Numbers already issued are kept.

create function private.stamp_series()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  first_year integer;
  fy text;
  stem text;
  n integer;
begin
  if tg_op = 'INSERT' then
    first_year := extract(year from new.date)::integer - case when extract(month from new.date) < 4 then 1 else 0 end;
    fy := first_year::text || '-' || lpad(((first_year + 1) % 100)::text, 2, '0');
    stem := 'AMX/' || tg_argv[0] || '/';
    insert into public.counters as c (prefix, last_value) values (stem || fy, 1)
    on conflict (prefix) do update set last_value = c.last_value + 1
    returning c.last_value into n;
    new.id := stem || lpad(n::text, greatest(3, char_length(n::text)), '0') || '/' || fy;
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

revoke all on function private.stamp_series() from public, anon, authenticated;

drop trigger stamp on public.estimates;
create trigger stamp before insert or update on public.estimates
  for each row execute function private.stamp_series('QO');
drop trigger stamp on public.proformas;
create trigger stamp before insert or update on public.proformas
  for each row execute function private.stamp_series('PI');
