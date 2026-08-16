-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 19 (continued): TikTok Shop
-- order/line-item tracking, matching the Shopify pattern (Module 16)
-- for the same reason — idempotency against webhook retries.
-- =====================================================================

alter table public.packages
  add column tiktok_order_id text,
  add column tiktok_line_item_id text;

create unique index packages_tiktok_line_item_id_idx
  on public.packages (tiktok_line_item_id)
  where tiktok_line_item_id is not null;
