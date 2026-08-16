-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 60: Claims Command Center
--
-- Section 41. Module 28 already built claims with most of the source
-- document's ten requested fields (claim_type, deadline, status,
-- requested_resolution, refund_amount_jpy, resolution_notes) — this
-- module fills the four genuine gaps rather than rebuilding claims:
-- an evidence checklist, responsible party, carrier/seller
-- communication log, and expected response date.
--
-- The evidence checklist is deliberately informational, not an
-- auto-matched progress indicator — claim_evidence's own description
-- field is free text with no structured category, so there's no
-- reliable way to programmatically confirm "3 of 4 required items
-- submitted" without risking a false claim. Staff and customers see
-- what's needed per claim type; whether it's actually been provided
-- is a human judgment, same as it already was.
-- =====================================================================

create type public.claim_responsible_party as enum ('HANNA', 'SELLER', 'CARRIER', 'CUSTOMER');
create type public.claim_communication_direction as enum ('SENT', 'RECEIVED');
create type public.claim_communication_party as enum ('SELLER', 'CARRIER');

alter table public.claims
  add column responsible_party public.claim_responsible_party,
  add column expected_response_date date;

create table public.claim_type_evidence_requirements (
  id uuid primary key default gen_random_uuid(),
  claim_type public.claim_type not null,
  evidence_description text not null
);

alter table public.claim_type_evidence_requirements enable row level security;

create policy "claim_type_evidence_requirements: public read"
  on public.claim_type_evidence_requirements for select
  using ((select auth.uid()) is not null);

create policy "claim_type_evidence_requirements: staff write"
  on public.claim_type_evidence_requirements for all
  using (public.is_staff())
  with check (public.is_staff());

insert into public.claim_type_evidence_requirements (claim_type, evidence_description) values
  ('INCORRECT_ITEM', 'Photo of the item received'),
  ('INCORRECT_ITEM', 'Original product listing or order confirmation'),
  ('DAMAGED_PRODUCT', 'Photos of the damage'),
  ('DAMAGED_PRODUCT', 'Unboxing video, if available (Module 59)'),
  ('DAMAGED_PRODUCT', 'Packing slip'),
  ('MISSING_ACCESSORY', 'Photo of the item and packaging as received'),
  ('MISSING_ACCESSORY', 'Original listing showing the missing accessory'),
  ('SELLER_CANCELLATION', 'Seller cancellation notice or message'),
  ('MARKETPLACE_DISPUTE', 'Screenshots of the marketplace listing and communication'),
  ('RETURN_TO_SELLER', 'Photos of the item condition before return'),
  ('INTERNATIONAL_SHIPPING_CLAIM', 'Tracking history screenshot'),
  ('INTERNATIONAL_SHIPPING_CLAIM', 'Photos of any shipping damage'),
  ('LOST_PACKAGE', 'Tracking history showing the last known status'),
  ('CUSTOMS_DOCUMENTATION_PROBLEM', 'Customs notice or documentation received');

create table public.claim_communications (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete cascade,
  direction public.claim_communication_direction not null,
  party public.claim_communication_party not null,
  content text not null,
  communicated_at timestamptz not null default now(),
  logged_by uuid not null references public.profiles (id)
);

alter table public.claim_communications enable row level security;

create policy "claim_communications: customer read own"
  on public.claim_communications for select
  using (
    exists (
      select 1 from public.claims c
      where c.id = claim_id and c.customer_id = (select auth.uid())
    )
  );

create policy "claim_communications: staff full access"
  on public.claim_communications for all
  using (public.is_staff())
  with check (public.is_staff());
