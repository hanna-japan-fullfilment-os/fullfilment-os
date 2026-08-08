-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 18 (continued): partner webhook
-- callbacks.
--
-- Two additions: api_keys gets a webhook URL + a signing secret, and
-- packages gets a record of WHICH api key created it (previously only
-- packages.source = 'API_PARTNER' was tracked — enough to know a
-- package came from a partner, not enough to know which partner to
-- notify).
-- =====================================================================

alter table public.api_keys
  add column webhook_url text,
  add column webhook_secret text;

alter table public.packages
  add column created_via_api_key_id uuid references public.api_keys (id);
