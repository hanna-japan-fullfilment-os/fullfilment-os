-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 44: Shared Consolidation
--
-- Section 25. Deliberately NOT built by retrofitting consolidation_jobs
-- and packages to merge multiple customers' items into one job row —
-- both tables, and the packing/shipping pipeline built on top of them
-- across a dozen earlier modules, assume single-customer ownership
-- throughout. Retrofitting that would be enormous, risky surgery for
-- one module. Instead: a group coordinates cost-splitting for a
-- shared shipment while each member's packages stay under their own
-- ownership the whole time — which also matches the source document's
-- own ask for "individual customs information where required" (real
-- customs declarations need true per-item ownership/value regardless
-- of shared packaging, so packages genuinely should NOT be merged
-- under one customer_id).
--
-- Settlement is real cost-split MATH from real package data
-- (weight_g, dimensions, declared_value_jpy — all already exist), but
-- deliberately does not auto-execute multi-party wallet transfers —
-- staff use the computed breakdown to settle manually through Module
-- 43's already-tested wallet tools, composing a proven mechanism
-- rather than writing new automated multi-party settlement logic that
-- could introduce its own bug.
-- =====================================================================

create type public.cost_allocation_method as enum ('ACTUAL_WEIGHT', 'VOLUMETRIC', 'PRODUCT_VALUE', 'EQUAL_SHARE', 'CUSTOM');
create type public.group_status as enum ('OPEN', 'FINALIZED');
create type public.group_member_status as enum ('INVITED', 'ACCEPTED', 'DECLINED');

create table public.consolidation_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  admin_customer_id uuid not null references public.profiles (id),
  cost_allocation_method public.cost_allocation_method not null default 'EQUAL_SHARE',
  status public.group_status not null default 'OPEN',
  created_at timestamptz not null default now()
);

alter table public.consolidation_groups enable row level security;

create policy "consolidation_groups: admin full access"
  on public.consolidation_groups for all
  using ((select auth.uid()) = admin_customer_id)
  with check ((select auth.uid()) = admin_customer_id);

create policy "consolidation_groups: member read"
  on public.consolidation_groups for select
  using (
    exists (
      select 1 from public.consolidation_group_members m
      where m.group_id = id and m.customer_id = (select auth.uid()) and m.status = 'ACCEPTED'
    )
  );

create policy "consolidation_groups: staff read all"
  on public.consolidation_groups for select
  using (public.is_staff());

create table public.consolidation_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.consolidation_groups (id) on delete cascade,
  customer_id uuid not null references public.profiles (id),
  invited_by uuid not null references public.profiles (id),
  status public.group_member_status not null default 'INVITED',
  joined_at timestamptz,
  unique (group_id, customer_id)
);

alter table public.consolidation_group_members enable row level security;

-- A member can always see their OWN membership row (so they know
-- they've been invited at all), and can see fellow members only once
-- they've accepted — an invitee shouldn't see the full participant
-- list of a group they haven't joined yet.
create policy "consolidation_group_members: own row"
  on public.consolidation_group_members for select
  using ((select auth.uid()) = customer_id);

create policy "consolidation_group_members: fellow accepted members"
  on public.consolidation_group_members for select
  using (
    exists (
      select 1 from public.consolidation_group_members me
      where me.group_id = group_id and me.customer_id = (select auth.uid()) and me.status = 'ACCEPTED'
    )
  );

create policy "consolidation_group_members: admin manage"
  on public.consolidation_group_members for all
  using (exists (select 1 from public.consolidation_groups g where g.id = group_id and g.admin_customer_id = (select auth.uid())))
  with check (exists (select 1 from public.consolidation_groups g where g.id = group_id and g.admin_customer_id = (select auth.uid())));

-- A member accepting/declining their OWN invitation — no status-gating
-- risk of the Module 24 shape, since this is the member's own row and
-- the only meaningful transition (INVITED -> ACCEPTED/DECLINED) has no
-- narrow precondition that could silently fail the way a package's
-- status-gated update did.
create policy "consolidation_group_members: member responds to own invite"
  on public.consolidation_group_members for update
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "consolidation_group_members: staff read all"
  on public.consolidation_group_members for select
  using (public.is_staff());

-- Which of a member's own packages they're contributing to a shared
-- shipment. The package itself is never reassigned to a different
-- owner — it stays exactly where Module 4's packages table already
-- has it, this table just tags it as part of a shared shipment.
create table public.consolidation_group_contributions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.consolidation_groups (id) on delete cascade,
  customer_id uuid not null references public.profiles (id),
  package_id uuid not null references public.packages (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (group_id, package_id)
);

alter table public.consolidation_group_contributions enable row level security;

create policy "consolidation_group_contributions: accepted member manage own"
  on public.consolidation_group_contributions for all
  using (
    (select auth.uid()) = customer_id
    and exists (
      select 1 from public.consolidation_group_members m
      where m.group_id = group_id and m.customer_id = (select auth.uid()) and m.status = 'ACCEPTED'
    )
  )
  with check (
    (select auth.uid()) = customer_id
    and exists (
      select 1 from public.consolidation_group_members m
      where m.group_id = group_id and m.customer_id = (select auth.uid()) and m.status = 'ACCEPTED'
    )
    -- The contributed package must actually belong to the contributing
    -- member — without this, a member could tag someone else's
    -- package_id under their own customer_id, since packages and this
    -- table are otherwise unrelated by foreign key alone.
    and exists (
      select 1 from public.packages p
      where p.id = package_id and p.customer_id = (select auth.uid())
    )
  );

create policy "consolidation_group_contributions: fellow accepted members read"
  on public.consolidation_group_contributions for select
  using (
    exists (
      select 1 from public.consolidation_group_members m
      where m.group_id = group_id and m.customer_id = (select auth.uid()) and m.status = 'ACCEPTED'
    )
  );

create policy "consolidation_group_contributions: staff read all"
  on public.consolidation_group_contributions for select
  using (public.is_staff());
