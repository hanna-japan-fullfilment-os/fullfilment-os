-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 58: Customer Protection Tiers
--
-- Section 39: "Hanna could simplify this into clear tiers." Genuinely
-- a bundling/naming layer over primitives this build already has —
-- Module 24's inspection tiers, Module 38's packaging policies,
-- Module 9's shipment insurance field, Module 28's claims — not a new
-- protection engine. Selecting a tier has one real causal effect:
-- calling Module 24's already-tested request_inspection_tier RPC with
-- the tier's mapped inspection level, the same function the existing
-- per-package inspection request flow already uses. Everything else
-- (suggested packaging, suggested insurance, priority claims) is
-- honestly informational — surfaced to staff, not silently
-- auto-applied to systems (packaging policy selection, shipment
-- insurance) that operate at a different point in the pipeline than
-- package-level tier selection.
--
-- Tier definitions are staff-editable reference data, same "Hanna's
-- own operational parameter" pattern as Module 38's packaging
-- policies — not hardcoded, since these are Hanna's own service
-- definitions to tune, not external facts.
-- =====================================================================

create type public.protection_tier_key as enum ('BASIC', 'PURCHASE', 'FULL', 'COLLECTOR');

create table public.protection_tiers (
  tier_key public.protection_tier_key primary key,
  name text not null,
  description text,
  included_features text[] not null,
  maps_to_inspection_tier public.inspection_tier not null,
  suggests_insurance boolean not null default false,
  suggested_packaging_policy text,
  priority_claims boolean not null default false
);

alter table public.protection_tiers enable row level security;

create policy "protection_tiers: public read"
  on public.protection_tiers for select
  using ((select auth.uid()) is not null);

create policy "protection_tiers: staff write"
  on public.protection_tiers for all
  using (public.is_staff())
  with check (public.is_staff());

insert into public.protection_tiers (tier_key, name, included_features, maps_to_inspection_tier, suggests_insurance, suggested_packaging_policy, priority_claims) values
  ('BASIC', 'Basic protection', array['Warehouse arrival confirmation', 'Exterior package check', 'Carrier tracking'], 'FREE', false, null, false),
  ('PURCHASE', 'Purchase protection', array['Correct item check', 'Basic condition check', 'Seller dispute assistance'], 'FREE', false, null, false),
  ('FULL', 'Full protection', array['Detailed inspection', 'Additional packaging', 'Shipping insurance', 'Claim assistance', 'Evidence package'], 'DETAILED', true, 'MAXIMUM_PROTECTION', false),
  ('COLLECTOR', 'Collector protection', array['Seal and box-condition documentation', 'Serial-number photographs', 'Video inspection', 'Maximum-protection packaging', 'Priority claims handling'], 'PREMIUM_VIDEO', true, 'MAXIMUM_PROTECTION', true);

create table public.package_protection_selections (
  package_id uuid primary key references public.packages (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  tier_key public.protection_tier_key not null references public.protection_tiers (tier_key),
  selected_at timestamptz not null default now()
);

alter table public.package_protection_selections enable row level security;

create policy "package_protection_selections: customer full access to own"
  on public.package_protection_selections for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "package_protection_selections: staff read all"
  on public.package_protection_selections for select
  using (public.is_staff());
