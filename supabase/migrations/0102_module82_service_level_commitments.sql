-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 82: Customer-Visible
-- Service-Level Commitments
--
-- Section 63: "Show expected processing times: package registration
-- within one business day, standard photos within one business day,
-- detailed inspection within two business days, consolidation within
-- two business days, claim response within one business day.
-- Customers should see when an operation is inside or outside the
-- expected time."
--
-- All five commitment definitions are real, staff-editable rows (not
-- hardcoded constants) — but only three are computed as a real
-- on-time/late status against live data: detailed inspection,
-- consolidation, and claim response. Package registration and
-- standard photos are honestly NOT reliably measurable in this
-- system's current architecture — checked directly before assuming
-- otherwise: receivePackage() (Module 1) captures weight, photo, and
-- full registration in one atomic action in the dominant flow, so
-- there's no meaningful timestamp distinct from packages.created_at
-- to measure a "start" against. Storing the commitment value anyway
-- (for the document's own stated threshold to be visible and
-- staff-editable) is honest; computing a fake status against it would
-- not be.
-- =====================================================================

create type public.sla_operation_type as enum (
  'PACKAGE_REGISTRATION', 'STANDARD_PHOTOS', 'DETAILED_INSPECTION', 'CONSOLIDATION', 'CLAIM_RESPONSE'
);

create table public.service_level_commitments (
  operation_type public.sla_operation_type primary key,
  expected_business_days integer not null,
  description text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);

alter table public.service_level_commitments enable row level security;

create policy "service_level_commitments: public read"
  on public.service_level_commitments for select
  using ((select auth.uid()) is not null);

create policy "service_level_commitments: staff write"
  on public.service_level_commitments for all
  using (public.is_staff())
  with check (public.is_staff());

insert into public.service_level_commitments (operation_type, expected_business_days, description) values
  ('PACKAGE_REGISTRATION', 1, 'Logging a package into your account after it physically arrives'),
  ('STANDARD_PHOTOS', 1, 'Standard photos of your package'),
  ('DETAILED_INSPECTION', 2, 'A detailed inspection you requested'),
  ('CONSOLIDATION', 2, 'Consolidating your packages into one shipment'),
  ('CLAIM_RESPONSE', 1, 'A first response to a claim you filed');
