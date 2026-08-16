-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 23: Brazil Landed-Cost Calculator
--
-- The source document is explicit that Brazil's import tax rules
-- changed for declarations registered from May 12, 2026 — after this
-- build's reliable knowledge cutoff (end of January 2026). Rather than
-- hardcode a specific tax percentage as if it's confidently current
-- (which it might not be, and getting this wrong has real financial
-- consequences for customers), this stores rules as versioned,
-- database-backed rows an admin can review and update without a code
-- deploy — exactly what section 57 of the source document asks for.
--
-- The seed row below is a PLACEHOLDER, explicitly marked as such via
-- needs_verification = true. Do not treat it as accurate current
-- Brazilian tax law — verify against Receita Federal / Remessa
-- Conforme's actual current rules before using this for real customer
-- estimates.
-- =====================================================================

create table public.landed_cost_rules (
  id uuid primary key default gen_random_uuid(),
  rule_version text not null,
  effective_date date not null,
  destination_state text,
  shipment_type text not null default 'PERSONAL',
  import_tax_percent numeric not null,
  icms_percent numeric not null,
  de_minimis_threshold_usd numeric,
  source_description text,
  source_url text,
  needs_verification boolean not null default true,
  last_reviewed_at date not null default current_date,
  active boolean not null default true,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

comment on table public.landed_cost_rules is
  'Versioned Brazil import tax rules for the landed-cost calculator (Module 23). Multiple active rows can coexist — the calculator picks the most specific match (destination_state match beats a null/wildcard row) among rows where effective_date <= today, active = true. needs_verification = true means the values have not been confirmed against current official sources and should not be trusted for real customer-facing estimates without review.';

alter table public.landed_cost_rules enable row level security;

create policy "landed_cost_rules: staff read all"
  on public.landed_cost_rules for select
  using (public.is_staff());

create policy "landed_cost_rules: admin write"
  on public.landed_cost_rules for all
  using (public.is_admin())
  with check (public.is_admin());

-- Placeholder seed, NOT verified current Brazilian tax law — see the
-- table comment and needs_verification above. Rough figures based on
-- this build's general understanding of the Remessa Conforme program's
-- structure prior to the May 2026 rule change the source document
-- itself flags as having happened — i.e., specifically NOT confirmed
-- to reflect rules in effect after that date.
insert into public.landed_cost_rules (
  rule_version, effective_date, destination_state, shipment_type,
  import_tax_percent, icms_percent, de_minimis_threshold_usd,
  source_description, needs_verification
)
values (
  'PLACEHOLDER-UNVERIFIED', '2026-01-01', null, 'PERSONAL',
  60, 17, 50,
  'Illustrative placeholder only — NOT verified against current Receita Federal / Remessa Conforme rules, particularly given the source document notes a rule change for declarations from May 12, 2026 (after this build''s reliable knowledge). Do not use for real customer estimates without review.',
  true
);
