-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 50: Subscription Replenishment
--
-- Section 31. "The user approves before purchase unless they have
-- enabled explicit automatic-replenishment rules" — this build has NO
-- saved-payment-method or off-session-charge infrastructure anywhere
-- (every existing payment flow, Modules 9/19/21/41/45, requires the
-- customer to complete a real Stripe Checkout session in the moment).
-- That's a decisive technical fact, not a policy choice: true
-- unattended auto-purchase literally cannot be built here without
-- adding an entirely new payment-storage system this pass doesn't
-- build. auto_replenish_enabled therefore means something more modest
-- and honest: Hanna proactively creates the reorder quotation and
-- sends the payment link without waiting to be asked, but the
-- customer still always completes a real Stripe checkout themselves —
-- "the user approves before purchase" holds in every case, not just
-- when the flag is off.
--
-- estimated_duration_days is a real, staff/customer-set operational
-- estimate (like Module 38's packaging padding weights), not a
-- verified fact about the outside world — no "needs_verification"
-- flag the way carrier_restrictions carries one, since Hanna doesn't
-- claim to know exactly how fast any individual customer uses a
-- product.
-- =====================================================================

create type public.subscription_status as enum ('ACTIVE', 'PAUSED', 'CANCELLED');

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id),
  bundle_name text,
  estimated_duration_days integer not null,
  last_purchase_date date not null,
  auto_replenish_enabled boolean not null default false,
  status public.subscription_status not null default 'ACTIVE',
  created_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "subscriptions: customer full access to own"
  on public.subscriptions for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "subscriptions: staff read all"
  on public.subscriptions for select
  using (public.is_staff());

create table public.subscription_reminders (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  estimated_depletion_date date not null,
  auto_quotation_request_id uuid references public.personal_shopping_requests (id),
  created_at timestamptz not null default now()
);

alter table public.subscription_reminders enable row level security;

create policy "subscription_reminders: customer read own"
  on public.subscription_reminders for select
  using (
    exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.customer_id = (select auth.uid())
    )
  );

create policy "subscription_reminders: staff read all"
  on public.subscription_reminders for select
  using (public.is_staff());

-- No customer/staff INSERT policy on reminders — every row is written
-- by the cron job's service-role client, same as Module 46's
-- sourcing_request_findings.
