-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 18 (continued): a distinct
-- package source for packages created by a partner integration via
-- API key, rather than a customer, staff member, or a specific
-- known-channel webhook (Shopify/WhatsApp/TikTok).
-- =====================================================================

alter table public.packages drop constraint packages_source_check;
alter table public.packages add constraint packages_source_check
  check (source in ('CUSTOMER_ADDED', 'STAFF_MANUAL', 'SHOPIFY', 'WHATSAPP', 'TIKTOK', 'API_PARTNER'));
