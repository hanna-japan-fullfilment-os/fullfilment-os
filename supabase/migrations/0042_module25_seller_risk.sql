-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 25: Authenticity & Seller-Risk
-- Intelligence
--
-- Section 5 asks for live seller ratings, transaction counts, and
-- account age from Japanese marketplaces (Mercari, Yahoo Auctions,
-- Rakuma). That's live third-party data with no real API access
-- available here, and — unlike DHL/FedEx's tracking APIs — no
-- documented structure to build an honest stub against. Automated
-- scraping isn't something this build does regardless of API access.
--
-- What IS buildable, and what the source document itself calls it:
-- an internal intelligence system. Staff do the research (visiting the
-- actual marketplace listing) and record structured findings here —
-- the value compounds over time, since the second customer ordering
-- from a seller Hanna already assessed benefits from that first
-- assessment instantly, without staff repeating the work.
-- =====================================================================

create type public.risk_level as enum ('LOW', 'MEDIUM', 'HIGH');

create table public.seller_risk_assessments (
  id uuid primary key default gen_random_uuid(),
  marketplace text not null,
  seller_identifier text not null,
  seller_rating text,
  transaction_count integer,
  account_age_estimate text,
  negative_review_patterns boolean not null default false,
  negative_review_notes text,
  suspicious_wording boolean not null default false,
  suspicious_wording_notes text,
  stock_photo_usage boolean not null default false,
  price_below_market boolean not null default false,
  returns_available boolean,
  estimated_counterfeit_risk public.risk_level not null default 'LOW',
  hanna_recommendation public.risk_level not null default 'LOW',
  notes text,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (marketplace, seller_identifier)
);

comment on table public.seller_risk_assessments is
  'Staff-researched seller risk profiles, keyed by (marketplace, seller_identifier) so re-assessing the same seller updates the existing record rather than creating a duplicate — the compounding value of this being an internal intelligence system, not a one-off note.';

alter table public.seller_risk_assessments enable row level security;

create policy "seller_risk_assessments: staff all"
  on public.seller_risk_assessments for all
  using (public.is_staff())
  with check (public.is_staff());

alter table public.personal_shopping_requests
  add column seller_risk_assessment_id uuid references public.seller_risk_assessments (id);

-- Customers never browse this table directly — they only ever see a
-- summary when it's linked to their own request. RLS on a joined table
-- applies independently of the parent row's own policy, so without
-- this, a customer reading their own personal_shopping_requests row
-- would get a silent null for the nested seller_risk_assessments join
-- even on their own data — this policy is what makes that join
-- actually resolve, scoped narrowly to "only assessments linked to a
-- request I own," not a general read grant.
create policy "seller_risk_assessments: customer read via own request"
  on public.seller_risk_assessments for select
  using (exists (
    select 1 from public.personal_shopping_requests r
    where r.seller_risk_assessment_id = seller_risk_assessments.id
      and r.customer_id = (select auth.uid())
  ));
