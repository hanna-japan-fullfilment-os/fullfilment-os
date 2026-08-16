-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 74: Fraud and Abuse Protection
--
-- Section 55: "You will need controls for: stolen payment methods,
-- chargebacks, account takeover, reshipping fraud, counterfeit
-- declarations, prohibited products, suspicious high-value purchases,
-- multiple accounts, mismatched identity information, customers
-- requesting illegal undervaluation, marketplace seller collusion.
-- Use risk scoring and manual review instead of blindly blocking
-- every unusual customer."
--
-- One unified review queue, reusing Module 73's exact proven shape
-- (owner, deadline, status, resolution) — the document's own
-- "risk scoring and manual review, not blind blocking" principle is
-- the same operational shape as an exception queue, just scored
-- rather than purely categorical.
--
-- Automatic detection is honestly wired for the three vectors this
-- build has real, reliable data for: SUSPICIOUS_HIGH_VALUE (a real
-- rolling-window sum from financial_ledger_entries), PROHIBITED_PRODUCT
-- (composing Module 27's real restriction checker), and
-- SELLER_COLLUSION_PATTERN (repeated buyer-seller pairs in Module
-- 63's real marketplace_purchases). The other eight risk types exist
-- as real, fully-tracked manual flags in the same table — but are not
-- auto-detected, and for good reason, not just missing effort:
-- stolen payment methods and chargebacks are Stripe's own domain
-- (disputes surface via Stripe's dashboard/webhooks, not modeled as a
-- customer risk flag here); account takeover has no login/session
-- anomaly tracking anywhere in this build; reshipping fraud, as
-- classically understood (repeated shipping to different addresses),
-- is structurally impossible to detect here — profiles have exactly
-- one registered address, shipments have no per-shipment destination
-- field at all; counterfeit declarations, multiple accounts,
-- mismatched identity, and illegal undervaluation requests all
-- require a human judgment call this system doesn't attempt to
-- automate, matching the same honest boundary Modules 54 and 73
-- already drew between "detectable" and "requires judgment."
-- =====================================================================

create type public.fraud_risk_type as enum (
  'STOLEN_PAYMENT_METHOD', 'CHARGEBACK', 'ACCOUNT_TAKEOVER', 'RESHIPPING_FRAUD', 'COUNTERFEIT_DECLARATION',
  'PROHIBITED_PRODUCT', 'SUSPICIOUS_HIGH_VALUE', 'MULTIPLE_ACCOUNTS', 'MISMATCHED_IDENTITY',
  'ILLEGAL_UNDERVALUATION_REQUEST', 'SELLER_COLLUSION_PATTERN'
);
create type public.fraud_review_status as enum ('OPEN', 'IN_REVIEW', 'CLEARED', 'CONFIRMED_ABUSE', 'ACCOUNT_ACTIONED');

create table public.fraud_review_queue (
  id uuid primary key default gen_random_uuid(),
  risk_type public.fraud_risk_type not null,
  customer_id uuid references public.profiles (id) on delete cascade,
  reference_type text,
  reference_id uuid,
  risk_score integer not null check (risk_score between 0 and 100),
  risk_signals text[] not null default '{}',
  description text not null,
  owner_id uuid references public.profiles (id),
  deadline timestamptz,
  status public.fraud_review_status not null default 'OPEN',
  resolution_notes text,
  resolved_by uuid references public.profiles (id),
  resolved_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.fraud_review_queue enable row level security;

create policy "fraud_review_queue: staff full access"
  on public.fraud_review_queue for all
  using (public.is_staff())
  with check (public.is_staff());

-- No customer-facing policy at all, deliberately — a customer must
-- never be able to see that they've been flagged, matching how real
-- fraud/risk review systems operate; surfacing this would let a bad
-- actor learn what specifically tripped detection and route around it.
