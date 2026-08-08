-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 16: Shopify Integration (foundation)
--
-- Shopify is not a separate system here — it's another SOURCE of
-- packages into the same warehouse/customer/shipping pipeline already
-- built. This migration adds:
--   1. profiles.cpf — required for Brazilian customs (Correios has
--      mandated CPF/CNPJ on international parcels since 2016),
--      independent of Shopify. Real correctness fix, not just a
--      Shopify accommodation.
--   2. packages.source/shopify_order_id/shopify_line_item_id/
--      carrier_name — so a package can originate from a webhook
--      instead of customer/staff entry, stay idempotent against
--      Shopify's at-least-once webhook delivery, and track which
--      carrier an INBOUND purchase shipped via (Yamato, Sagawa, Japan
--      Post domestic, etc. — a much wider set than the 4 international
--      outbound carriers already modeled).
--   3. products.shopify_product_id/shopify_variant_id — lets a Shopify
--      order line item resolve to an internal product for automatic
--      weight/HS code/customs description fill.
--   4. shopify_webhook_events — audit log and idempotency guard, since
--      Shopify retries webhook delivery on anything but a 200 response.
-- =====================================================================

alter table public.profiles
  add column cpf text;

-- Loose format check, not a full CPF checksum validator (that belongs
-- in application code where a real library can do it properly) — just
-- enough to catch obviously-wrong input at the database level.
alter table public.profiles
  add constraint profiles_cpf_format check (cpf is null or cpf ~ '^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$');

alter table public.packages
  add column source text not null default 'CUSTOMER_ADDED' check (source in ('CUSTOMER_ADDED', 'STAFF_MANUAL', 'SHOPIFY')),
  add column shopify_order_id text,
  add column shopify_line_item_id text,
  add column carrier_name text;

-- A given Shopify line item should only ever produce one package, even
-- if Shopify retries the webhook.
create unique index packages_shopify_line_item_id_idx
  on public.packages (shopify_line_item_id)
  where shopify_line_item_id is not null;

alter table public.products
  add column shopify_product_id text,
  add column shopify_variant_id text;

create unique index products_shopify_variant_id_idx
  on public.products (shopify_variant_id)
  where shopify_variant_id is not null;

create table public.shopify_webhook_events (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  shopify_order_id text not null,
  payload jsonb not null,
  status text not null default 'RECEIVED' check (status in ('RECEIVED', 'PROCESSED', 'NEEDS_PROFILE', 'FAILED')),
  error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

alter table public.shopify_webhook_events enable row level security;

create policy "shopify_webhook_events: staff read all"
  on public.shopify_webhook_events for select
  using (public.is_staff());

-- Idempotency: don't fully process the same (topic, order) twice, even
-- under concurrent webhook retries.
create unique index shopify_webhook_events_topic_order_idx
  on public.shopify_webhook_events (topic, shopify_order_id);
