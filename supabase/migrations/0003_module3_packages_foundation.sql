-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 3: Customer Dashboard
-- (packages foundation)
--
-- The dashboard needs real package data to summarize, so this migration
-- brings forward a minimal version of the `packages` table originally
-- scoped as Module 4. It only covers what a customer needs: registering
-- an expected tracking number and seeing status. Module 4 extends this
-- SAME table with the columns and RLS a warehouse staff member needs to
-- actually receive, weigh, and photograph a package — it does not
-- replace it.
-- =====================================================================

create type public.package_status as enum (
  'EXPECTED',       -- customer registered a tracking number, not arrived yet
  'ARRIVED',        -- physically at the warehouse, not yet logged in detail
  'INSPECTION',     -- staff reviewing contents/condition
  'STORED',         -- logged and shelved, ready for consolidation
  'CONSOLIDATING',  -- part of an active consolidation job
  'READY_TO_SHIP',  -- packed, awaiting carrier handoff
  'SHIPPED'         -- left the warehouse
);

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  tracking_number text,
  merchant text,
  description text,
  status public.package_status not null default 'EXPECTED',
  weight_g integer,
  length_cm numeric,
  width_cm numeric,
  height_cm numeric,
  photo_url text,
  notes text,
  expected_arrival_date date,
  received_date date,
  created_at timestamptz not null default now()
);

alter table public.packages enable row level security;

-- Customers can always read their own packages.
create policy "packages: read own"
  on public.packages for select
  using (auth.uid() = customer_id);

-- Staff can read every package — needed for receiving/inventory in
-- Module 4/5, granted now so that work doesn't need a second migration
-- just to add read access.
create policy "packages: staff read all"
  on public.packages for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- A customer may register a package for themselves — this is the
-- customer-facing "Add tracking number" action. It always starts as
-- EXPECTED; only staff move it further along the status pipeline.
create policy "packages: customer insert own expected"
  on public.packages for insert
  with check (
    auth.uid() = customer_id
    and status = 'EXPECTED'
  );

-- A customer may edit or delete their own package only while it's still
-- EXPECTED (i.e. before the warehouse has touched it). Once staff moves
-- it to ARRIVED or beyond, only staff can change it.
create policy "packages: customer update own while expected"
  on public.packages for update
  using (auth.uid() = customer_id and status = 'EXPECTED')
  with check (auth.uid() = customer_id and status = 'EXPECTED');

create policy "packages: customer delete own while expected"
  on public.packages for delete
  using (auth.uid() = customer_id and status = 'EXPECTED');

-- Staff can update any package (status transitions, weight, photos, etc.)
-- — the specific staff-side write workflow is built out in Module 4/5,
-- this policy just makes sure it isn't blocked by RLS when that lands.
create policy "packages: staff update all"
  on public.packages for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create index packages_customer_id_idx on public.packages (customer_id);
create index packages_status_idx on public.packages (status);
