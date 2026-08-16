-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 62: Resale from the Warehouse
--
-- Section 43: "Sometimes the customer changes their mind or receives
-- the wrong item. Instead of forcing international shipment, offer:
-- relist on a Japanese marketplace, sell to another Hanna customer,
-- return to seller, donate, recycle, dispose, hold for future
-- shipment. Hanna could charge a resale fee and reduce waste."
--
-- "Sell to another Hanna customer" is explicitly the seed for Section
-- 44 (Hanna internal marketplace, next) — this module records the
-- customer's chosen disposition and tracks its real financial outcome
-- (resale fee, proceeds), not the marketplace listing/browsing/
-- checkout flow itself. Same forward-reference discipline as Module
-- 61's alternative_chosen field: name the intent honestly, let the
-- next module build the real mechanism.
--
-- "Return to seller" composes Module 61 directly via a nullable link
-- rather than duplicating its deadline/shipping/fee/refund fields —
-- those only make sense for the seller-return case, not donate or
-- recycle.
-- =====================================================================

create type public.disposition_type as enum (
  'RELIST_JP_MARKETPLACE', 'SELL_TO_HANNA_CUSTOMER', 'RETURN_TO_SELLER', 'DONATE', 'RECYCLE', 'DISPOSE', 'HOLD_FOR_FUTURE_SHIPMENT'
);
create type public.disposition_status as enum ('REQUESTED', 'IN_PROGRESS', 'COMPLETE', 'CANCELLED');

create table public.disposition_requests (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  disposition_type public.disposition_type not null,
  return_request_id uuid references public.return_requests (id),
  resale_fee_jpy numeric(10, 2),
  proceeds_jpy numeric(10, 2),
  notes text,
  status public.disposition_status not null default 'REQUESTED',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.disposition_requests enable row level security;

create policy "disposition_requests: customer read own"
  on public.disposition_requests for select
  using ((select auth.uid()) = customer_id);

create policy "disposition_requests: customer create own"
  on public.disposition_requests for insert
  with check ((select auth.uid()) = customer_id);

create policy "disposition_requests: staff full access"
  on public.disposition_requests for all
  using (public.is_staff())
  with check (public.is_staff());
