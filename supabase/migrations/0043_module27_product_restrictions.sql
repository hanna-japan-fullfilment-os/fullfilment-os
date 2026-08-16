-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 27: Product Restrictions Checker
--
-- Section 7 lists: alcohol-based cosmetics, aerosols, perfume,
-- batteries, power banks, food, supplements, medication, plants/seeds,
-- oversized products, pressurized containers, flammable products,
-- products requiring special documentation. Module 17 already modeled
-- most of these — this adds the four genuinely missing: supplements,
-- medication, flammable, and a general "needs special paperwork" flag.
-- Power banks and pressurized containers are treated as covered by
-- contains_battery/is_aerosol/is_dangerous_goods rather than new
-- flags, since they're specific cases of those categories, not a
-- fundamentally different check.
--
-- carrier_restrictions follows the exact same honesty pattern as
-- Module 23's landed_cost_rules: real carrier hazard policies vary by
-- exact product/quantity and change over time, and this build has no
-- more confident, current knowledge of DHL/FedEx/Japan Post's exact
-- current restricted-goods lists than it does of Brazilian tax rates.
-- Versioned, database-backed, admin-editable — never hardcoded in
-- application code — with every seed row explicitly flagged as an
-- unverified placeholder.
-- =====================================================================

alter table public.products
  add column is_medication boolean not null default false,
  add column is_supplement boolean not null default false,
  add column is_flammable boolean not null default false,
  add column requires_special_documentation boolean not null default false,
  add column special_documentation_notes text;

create type public.restriction_level as enum ('PROHIBITED', 'RESTRICTED', 'ALLOWED_WITH_LIMITS');

create table public.carrier_restrictions (
  id uuid primary key default gen_random_uuid(),
  carrier public.shipping_carrier not null,
  hazard_category text not null,
  restriction_level public.restriction_level not null,
  requires_documentation boolean not null default false,
  notes text,
  source_description text,
  needs_verification boolean not null default true,
  last_reviewed_at date not null default current_date,
  active boolean not null default true,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (carrier, hazard_category)
);

comment on table public.carrier_restrictions is
  'Versioned per-carrier hazard restrictions for the pre-purchase restrictions checker (Module 27). needs_verification = true means the value has not been confirmed against the carrier''s current actual published restricted-goods policy and should not be trusted for a real customer-facing block/warning without review — same honesty posture as landed_cost_rules (Module 23).';

alter table public.carrier_restrictions enable row level security;

create policy "carrier_restrictions: staff read all"
  on public.carrier_restrictions for select
  using (public.is_staff());

create policy "carrier_restrictions: admin write"
  on public.carrier_restrictions for all
  using (public.is_admin())
  with check (public.is_admin());

insert into public.carrier_restrictions (carrier, hazard_category, restriction_level, requires_documentation, notes, needs_verification)
values
  ('JAPAN_POST_SURFACE', 'BATTERY', 'RESTRICTED', true, 'Placeholder — lithium batteries commonly require special declaration/packaging for surface mail; verify against current Japan Post rules.', true),
  ('JAPAN_POST_EMS', 'BATTERY', 'RESTRICTED', true, 'Placeholder — verify against current Japan Post EMS rules for lithium batteries.', true),
  ('DHL', 'BATTERY', 'RESTRICTED', true, 'Placeholder — verify against current DHL dangerous goods policy.', true),
  ('FEDEX', 'BATTERY', 'RESTRICTED', true, 'Placeholder — verify against current FedEx dangerous goods policy.', true),
  ('JAPAN_POST_SURFACE', 'AEROSOL', 'PROHIBITED', false, 'Placeholder — aerosols are commonly prohibited from postal air/surface mail; verify current rules.', true),
  ('JAPAN_POST_EMS', 'AEROSOL', 'PROHIBITED', false, 'Placeholder — verify current Japan Post EMS rules for aerosols.', true),
  ('JAPAN_POST_SURFACE', 'FLAMMABLE', 'PROHIBITED', false, 'Placeholder — verify current rules.', true),
  ('JAPAN_POST_EMS', 'FLAMMABLE', 'PROHIBITED', false, 'Placeholder — verify current rules.', true),
  ('JAPAN_POST_SURFACE', 'MEDICATION', 'RESTRICTED', true, 'Placeholder — medication often requires import permits on the receiving end; verify current rules and destination-country requirements.', true),
  ('JAPAN_POST_EMS', 'MEDICATION', 'RESTRICTED', true, 'Placeholder — verify current rules and destination-country requirements.', true)
on conflict (carrier, hazard_category) do nothing;
