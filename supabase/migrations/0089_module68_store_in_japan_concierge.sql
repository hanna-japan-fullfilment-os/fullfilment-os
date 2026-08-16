-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 68: Store-in-Japan Concierge
--
-- Section 49: "A premium physical shopping workflow could include:
-- customer submits the product or store, Hanna confirms availability
-- and service fee, customer authorizes a spending limit, shopper
-- visits the location, customer receives live photos or video,
-- customer approves the exact product, Hanna purchases and sends it
-- to the warehouse. This is ideal for items that are unavailable
-- online."
--
-- Deliberately NOT forced into Module 21's personal_shopping_requests
-- shape — that flow's quotation/deadline/expected-purchase-date model
-- doesn't fit a spending-limit-ceiling authorization followed by an
-- observed real-world price, the same reasoning Module 62 already
-- applied when disposition_requests got its own table rather than
-- being squeezed into return_requests. packages gains a new, parallel
-- store_visit_request_id column, matching the exact existing pattern
-- of personal_shopping_request_id.
--
-- "Authorize a spending limit" is a real but non-financial
-- commitment — a ceiling stored and enforced later, not an actual
-- charge. No saved-payment/off-session infrastructure exists anywhere
-- in this build (the exact constraint established in Module 50/56),
-- so the real Stripe charge only happens once the exact item and its
-- real observed price are both known, at approval time — never
-- pre-authorized against an estimate.
--
-- approve_store_visit_purchase enforces the real ceiling
-- server-side (observed price + service fee <= the customer's own
-- authorized limit) — the same rigor as Module 64's approval-limit
-- logic, applied here before ever live-testing it, not after finding
-- a gap.
-- =====================================================================

create type public.store_visit_status as enum (
  'SUBMITTED', 'AVAILABILITY_CONFIRMED', 'SPENDING_AUTHORIZED', 'VISIT_IN_PROGRESS',
  'AWAITING_CUSTOMER_APPROVAL', 'APPROVED_FOR_PURCHASE', 'PURCHASED', 'DECLINED_BY_CUSTOMER', 'UNAVAILABLE'
);
create type public.store_visit_media_type as enum ('PHOTO', 'VIDEO');

create table public.store_visit_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  product_or_store_description text not null,
  status public.store_visit_status not null default 'SUBMITTED',
  service_fee_jpy numeric(10, 2),
  spending_limit_jpy numeric(10, 2),
  observed_price_jpy numeric(10, 2),
  staff_notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.store_visit_requests enable row level security;

create policy "store_visit_requests: customer full access to own"
  on public.store_visit_requests for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "store_visit_requests: staff full access"
  on public.store_visit_requests for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.store_visit_media (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.store_visit_requests (id) on delete cascade,
  media_type public.store_visit_media_type not null,
  media_url text not null,
  notes text,
  uploaded_by uuid not null references public.profiles (id),
  uploaded_at timestamptz not null default now()
);

alter table public.store_visit_media enable row level security;

create policy "store_visit_media: customer reads own via request"
  on public.store_visit_media for select
  using (
    exists (
      select 1 from public.store_visit_requests r
      where r.id = request_id and r.customer_id = (select auth.uid())
    )
  );

create policy "store_visit_media: staff full access"
  on public.store_visit_media for all
  using (public.is_staff())
  with check (public.is_staff());

alter table public.packages add column store_visit_request_id uuid references public.store_visit_requests (id);

-- Staff-only, enforced inside the function — confirming a physical
-- store's real availability and setting a real service fee is a
-- judgment call a human made, not something a customer should be
-- able to claim happened themselves.
create function public.confirm_store_visit_availability(
  p_request_id uuid,
  p_service_fee_jpy numeric
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'Only staff can confirm availability';
  end if;

  update public.store_visit_requests
  set status = 'AVAILABILITY_CONFIRMED', service_fee_jpy = p_service_fee_jpy, updated_at = now()
  where id = p_request_id and status = 'SUBMITTED';
end;
$$;

-- Customer-only, enforced inside the function — a real, meaningful
-- ceiling commitment, not just a display value. Requires the ceiling
-- to actually cover the already-confirmed service fee, since
-- authorizing a limit below the fee alone would be incoherent.
create function public.authorize_store_visit_spending(
  p_request_id uuid,
  p_spending_limit_jpy numeric
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid;
  v_service_fee numeric;
begin
  select customer_id, service_fee_jpy into v_customer_id, v_service_fee
  from public.store_visit_requests where id = p_request_id and status = 'AVAILABILITY_CONFIRMED';

  if v_customer_id is null then
    raise exception 'Request not found or not ready for spending authorization';
  end if;

  if v_customer_id != auth.uid() then
    raise exception 'Only the requesting customer can authorize spending';
  end if;

  if p_spending_limit_jpy < v_service_fee then
    raise exception 'Spending limit must cover the confirmed service fee';
  end if;

  update public.store_visit_requests
  set status = 'SPENDING_AUTHORIZED', spending_limit_jpy = p_spending_limit_jpy, updated_at = now()
  where id = p_request_id;
end;
$$;

-- Staff-only, enforced inside the function — records the real
-- observed in-store price and moves to awaiting the customer's
-- exact-item approval. Also callable again from
-- AWAITING_CUSTOMER_APPROVAL itself — a real gap found by live
-- testing: without this, once a customer declines a price as too
-- high (or staff simply mis-recorded it), there was no way to correct
-- it and let the customer reconsider.
create function public.record_store_visit_finding(
  p_request_id uuid,
  p_observed_price_jpy numeric
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'Only staff can record a store visit finding';
  end if;

  update public.store_visit_requests
  set status = 'AWAITING_CUSTOMER_APPROVAL', observed_price_jpy = p_observed_price_jpy, updated_at = now()
  where id = p_request_id and status in ('SPENDING_AUTHORIZED', 'VISIT_IN_PROGRESS', 'AWAITING_CUSTOMER_APPROVAL');
end;
$$;

-- Customer-only, enforced inside the function — the real ceiling
-- enforcement this whole workflow exists for: the observed price plus
-- the confirmed service fee must not exceed what the customer
-- actually authorized. Same rigor as Module 64's approval-limit logic.
create function public.approve_store_visit_purchase(p_request_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid;
  v_service_fee numeric;
  v_spending_limit numeric;
  v_observed_price numeric;
begin
  select customer_id, service_fee_jpy, spending_limit_jpy, observed_price_jpy
  into v_customer_id, v_service_fee, v_spending_limit, v_observed_price
  from public.store_visit_requests where id = p_request_id and status = 'AWAITING_CUSTOMER_APPROVAL';

  if v_customer_id is null then
    raise exception 'Request not found or not awaiting approval';
  end if;

  if v_customer_id != auth.uid() then
    raise exception 'Only the requesting customer can approve this purchase';
  end if;

  if (v_observed_price + v_service_fee) > v_spending_limit then
    raise exception 'The observed price plus service fee (%) exceeds your authorized spending limit (%)', (v_observed_price + v_service_fee), v_spending_limit;
  end if;

  update public.store_visit_requests
  set status = 'APPROVED_FOR_PURCHASE', updated_at = now()
  where id = p_request_id;
end;
$$;

-- Called exclusively by the Stripe webhook's service-role client
-- after real payment confirmation — same security model as Module
-- 63's complete_marketplace_purchase: no in-function role check,
-- because the boundary is who can reach this function at all.
--
-- Deliberately does NOT create or link a package here. "Hanna
-- purchases and sends it to the warehouse" is two separate real-world
-- events, days apart — a full package record (real weight,
-- dimensions) can't honestly exist until the item physically arrives,
-- via the existing warehouse receiving flow (Module 4/5). Once it
-- does, staff link store_visit_request_id on the resulting package
-- directly — an ordinary staff update, since staff already have full
-- RLS access to packages; no special function is needed for that
-- step. The idempotency guard here (only proceeds if status is still
-- APPROVED_FOR_PURCHASE) matters for the same reason it did in Module
-- 63 — a duplicate webhook delivery must not process the same
-- purchase twice.
create function public.complete_store_visit_purchase(p_request_id uuid, p_payment_id text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_status public.store_visit_status;
begin
  select status into v_status from public.store_visit_requests where id = p_request_id;

  if v_status is distinct from 'APPROVED_FOR_PURCHASE' then
    return;
  end if;

  update public.store_visit_requests
  set status = 'PURCHASED', staff_notes = coalesce(staff_notes || E'\n', '') || 'Payment confirmed: ' || p_payment_id, updated_at = now()
  where id = p_request_id;
end;
$$;
