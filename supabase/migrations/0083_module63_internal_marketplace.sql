-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 63: Hanna Internal Marketplace
--
-- Section 44: "Customers could list eligible warehouse items for sale
-- to other customers. The product is already: in Japan, photographed,
-- identified, weighed, inspected, ready for consolidation. This
-- creates a trusted secondary marketplace with much lower uncertainty
-- than buying from an unknown external seller."
--
-- Direct continuation of Module 62's SELL_TO_HANNA_CUSTOMER
-- disposition seed — this module gives it the real listing/browsing/
-- purchase mechanism that was deliberately left unbuilt there.
--
-- A real purchase reassigns packages.customer_id from seller to
-- buyer — a meaningful, consequential operation, not a cosmetic
-- status change. complete_marketplace_purchase follows the exact
-- same security model as Module 21's mark_quotation_approved: no
-- in-function role check, because it's only ever meant to be called
-- by the Stripe webhook's service-role client after Stripe's own
-- signature verification confirms a real payment — the security
-- boundary is who can reach this function, not a check inside it.
-- Idempotency matters here specifically because the operation isn't
-- reversible by a simple undo: the function verifies the listing is
-- still ACTIVE before doing anything, so a duplicate webhook delivery
-- can't reassign ownership twice or double-charge a purchase record.
--
-- Listing browsing is intentionally readable by any authenticated
-- customer, not scoped to "own rows only" — that's the actual point
-- of a marketplace, a deliberate departure from this build's usual
-- customer-sees-own-data default.
-- =====================================================================

create type public.marketplace_listing_status as enum ('ACTIVE', 'SOLD', 'CANCELLED', 'REMOVED');
create type public.marketplace_purchase_status as enum ('PENDING_PAYMENT', 'PAID', 'CANCELLED');

create table public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null unique references public.packages (id),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  disposition_request_id uuid references public.disposition_requests (id),
  price_brl numeric(10, 2) not null,
  description text,
  status public.marketplace_listing_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  sold_at timestamptz
);

alter table public.marketplace_listings enable row level security;

create policy "marketplace_listings: any authenticated customer reads active listings"
  on public.marketplace_listings for select
  using (status = 'ACTIVE' or seller_id = (select auth.uid()) or public.is_staff());

create policy "marketplace_listings: seller manages own"
  on public.marketplace_listings for all
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()) and status != 'SOLD');

create policy "marketplace_listings: staff full access"
  on public.marketplace_listings for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.marketplace_purchases (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings (id),
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  price_paid_brl numeric(10, 2) not null,
  payment_id text,
  status public.marketplace_purchase_status not null default 'PENDING_PAYMENT',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.marketplace_purchases enable row level security;

create policy "marketplace_purchases: buyer reads own"
  on public.marketplace_purchases for select
  using (buyer_id = (select auth.uid()));

create policy "marketplace_purchases: seller reads purchases of their listings"
  on public.marketplace_purchases for select
  using (
    exists (
      select 1 from public.marketplace_listings l
      where l.id = listing_id and l.seller_id = (select auth.uid())
    )
  );

create policy "marketplace_purchases: buyer creates own pending purchase"
  on public.marketplace_purchases for insert
  with check (buyer_id = (select auth.uid()) and status = 'PENDING_PAYMENT');

create policy "marketplace_purchases: staff full access"
  on public.marketplace_purchases for all
  using (public.is_staff())
  with check (public.is_staff());

create function public.complete_marketplace_purchase(
  p_purchase_id uuid,
  p_payment_id text
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_listing_id uuid;
  v_buyer_id uuid;
  v_price_paid numeric(10, 2);
  v_listing_status public.marketplace_listing_status;
  v_package_id uuid;
begin
  select listing_id, buyer_id, price_paid_brl into v_listing_id, v_buyer_id, v_price_paid
  from public.marketplace_purchases where id = p_purchase_id;

  if v_listing_id is null then
    raise exception 'Purchase not found';
  end if;

  select status, package_id into v_listing_status, v_package_id
  from public.marketplace_listings where id = v_listing_id;

  -- Idempotency guard: if the listing is no longer ACTIVE, this
  -- purchase (or a competing one) has already been processed —
  -- reassigning ownership or marking sold again would be wrong.
  if v_listing_status != 'ACTIVE' then
    return;
  end if;

  update public.marketplace_purchases
  set status = 'PAID', payment_id = p_payment_id, paid_at = now()
  where id = p_purchase_id;

  update public.marketplace_listings
  set status = 'SOLD', sold_at = now()
  where id = v_listing_id;

  update public.packages
  set customer_id = v_buyer_id
  where id = v_package_id;
end;
$$;
