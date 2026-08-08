-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 1: Application Foundation
-- Run this in the Supabase SQL editor (or via `supabase db push`) on a
-- fresh project, before anything else.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------
create type public.user_role as enum ('CUSTOMER', 'WAREHOUSE', 'ADMIN');

-- ---------------------------------------------------------------------
-- Profiles
-- One row per auth.users row. Supabase auth owns email/password;
-- this table owns everything else about the person.
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  country text,
  language text default 'en',
  role public.user_role not null default 'CUSTOMER',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- A user can always read and update their own profile.
create policy "profiles: read own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles: update own"
  on public.profiles for update
  using (auth.uid() = id);

-- Staff (WAREHOUSE, ADMIN) can read every profile — they need this to
-- search customers by name/email during receiving (Module 5) and to
-- manage staff accounts.
create policy "profiles: staff read all"
  on public.profiles for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- Only ADMIN can change someone's role or create staff accounts directly
-- in the table (regular signups always land as CUSTOMER — see trigger
-- below).
create policy "profiles: admin update any"
  on public.profiles for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "profiles: admin insert any"
  on public.profiles for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

-- ---------------------------------------------------------------------
-- Auto-create a profile row whenever someone signs up via Supabase Auth.
-- Role always defaults to CUSTOMER here — staff accounts are promoted
-- afterward by an ADMIN (never self-assigned at signup).
-- ---------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------
-- Helper: promote a user to staff. Run manually from the SQL editor for
-- your first admin account, since no one is ADMIN yet to use the UI.
--   select public.promote_to_admin('the-users-email@example.com');
-- ---------------------------------------------------------------------
create function public.promote_to_admin(target_email text)
returns void
language sql
security definer set search_path = public
as $$
  update public.profiles set role = 'ADMIN' where email = target_email;
$$;
