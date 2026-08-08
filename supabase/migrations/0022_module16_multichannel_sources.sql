-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 16 extension: multi-channel order
-- sources (WhatsApp, TikTok Shop) and account auto-provisioning.
--
-- The schema change here is small — widening packages.source. The real
-- work is in the app layer: src/lib/customer-provisioning.ts now
-- creates a real account (via Supabase's admin invite API) when an
-- order arrives with no matching profile, instead of dead-ending at a
-- NEEDS_PROFILE log entry. That reuses handle_new_user and
-- handle_new_customer_profile from Modules 1/2 exactly as they already
-- work for a normal signup — no new trigger needed.
-- =====================================================================

alter table public.packages drop constraint packages_source_check;
alter table public.packages add constraint packages_source_check
  check (source in ('CUSTOMER_ADDED', 'STAFF_MANUAL', 'SHOPIFY', 'WHATSAPP', 'TIKTOK'));
