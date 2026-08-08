-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 2: Customer Warehouse Account
-- Run after 0001_module1_foundation.sql.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Warehouse accounts
-- Every CUSTOMER gets exactly one permanent warehouse code, used as the
-- "suite number" line on the address they give to Japanese stores so
-- incoming packages can be matched to the right person.
-- ---------------------------------------------------------------------
create table public.warehouse_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  warehouse_code text not null unique,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'DISABLED')),
  created_at timestamptz not null default now()
);

alter table public.warehouse_accounts enable row level security;

create policy "warehouse_accounts: read own"
  on public.warehouse_accounts for select
  using (auth.uid() = user_id);

create policy "warehouse_accounts: staff read all"
  on public.warehouse_accounts for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- Admins can disable/re-enable accounts directly (status is the only
-- field an admin should touch this way — code changes go through
-- regenerate_warehouse_code below so the sequence stays authoritative).
create policy "warehouse_accounts: admin update status"
  on public.warehouse_accounts for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

-- ---------------------------------------------------------------------
-- Code generation: HJ-000001, HJ-000002, ...
-- A sequence guarantees no two customers ever collide, even under
-- concurrent signups.
-- ---------------------------------------------------------------------
create sequence public.warehouse_code_seq start 1;

create function public.generate_warehouse_code()
returns text
language sql
security definer set search_path = public
as $$
  select 'HJ-' || lpad(nextval('public.warehouse_code_seq')::text, 6, '0');
$$;

-- ---------------------------------------------------------------------
-- Auto-create a warehouse account the moment a CUSTOMER profile exists.
-- Staff (WAREHOUSE/ADMIN) never get a warehouse account — they don't
-- ship packages to themselves through the platform.
-- ---------------------------------------------------------------------
create function public.handle_new_customer_profile()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.role = 'CUSTOMER' then
    insert into public.warehouse_accounts (user_id, warehouse_code)
    values (new.id, public.generate_warehouse_code());
  end if;
  return new;
end;
$$;

create trigger on_profile_created_customer
  after insert on public.profiles
  for each row execute procedure public.handle_new_customer_profile();

-- ---------------------------------------------------------------------
-- Admin: regenerate a customer's code (e.g. after a leak or fraud
-- concern). Old code is simply overwritten — packages already in the
-- system stay linked by user_id, not by the code string.
-- ---------------------------------------------------------------------
create function public.regenerate_warehouse_code(target_user_id uuid)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  new_code text;
begin
  if not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'ADMIN'
  ) then
    raise exception 'Only admins can regenerate warehouse codes';
  end if;

  new_code := public.generate_warehouse_code();

  update public.warehouse_accounts
  set warehouse_code = new_code
  where user_id = target_user_id;

  return new_code;
end;
$$;

-- ---------------------------------------------------------------------
-- Backfill: give any CUSTOMER profile created before this migration
-- (i.e. anyone who signed up while testing Module 1) a warehouse
-- account too, so nobody is missing one.
-- ---------------------------------------------------------------------
insert into public.warehouse_accounts (user_id, warehouse_code)
select p.id, public.generate_warehouse_code()
from public.profiles p
left join public.warehouse_accounts w on w.user_id = p.id
where p.role = 'CUSTOMER' and w.id is null;
