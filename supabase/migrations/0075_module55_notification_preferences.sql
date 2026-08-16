-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 55: Customer-Controlled
-- Notifications
--
-- Section 36. Only email and WhatsApp are real send mechanisms
-- anywhere in this codebase (src/lib/notify.ts) — no SMS provider, no
-- push notification service exist. Customers can still set a
-- preference for all five channels the source document lists (SMS,
-- app notification, and dashboard-only are recorded honestly as
-- preferences even though only email/WhatsApp currently act on them),
-- but this migration doesn't pretend a send mechanism exists where it
-- doesn't.
--
-- Defaults preserve existing behavior (opt-out, not opt-in) — every
-- notification call site built across this session so far sends
-- unconditionally, so a customer with no preference row set should
-- keep getting notified exactly as before, not go silent because they
-- never visited a settings page.
-- =====================================================================

create type public.notification_event_type as enum (
  'PURCHASE_COMPLETED', 'SELLER_SHIPPED', 'PACKAGE_ARRIVED', 'INSPECTION_COMPLETED', 'PROBLEM_DETECTED',
  'FREE_STORAGE_DEADLINE_APPROACHING', 'CONSOLIDATION_RECOMMENDATION_READY', 'SHIPPING_QUOTATION_READY',
  'EXCHANGE_RATE_TARGET_REACHED', 'CUSTOMS_UPDATE', 'DELIVERY_ATTEMPT', 'PRICE_DROP', 'RESTOCK',
  'AUCTION_ENDING', 'REFUND_ISSUED'
);

create table public.notification_preferences (
  customer_id uuid not null references public.profiles (id) on delete cascade,
  event_type public.notification_event_type not null,
  whatsapp_enabled boolean not null default true,
  email_enabled boolean not null default true,
  sms_enabled boolean not null default false,
  app_enabled boolean not null default true,
  dashboard_only boolean not null default false,
  primary key (customer_id, event_type)
);

alter table public.notification_preferences enable row level security;

create policy "notification_preferences: customer full access to own"
  on public.notification_preferences for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "notification_preferences: staff read all"
  on public.notification_preferences for select
  using (public.is_staff());
