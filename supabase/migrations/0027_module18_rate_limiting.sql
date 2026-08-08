-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 18 (continued): rate limiting.
--
-- api_request_logs existed since the original Module 18 migration
-- (0025) but nothing ever wrote to it — meaning "rate limiting" was
-- listed as a real gap, not a UI omission, because there was no data
-- for a limit to be checked against. This migration adds the
-- per-key limit; authenticatePartner (src/lib/api/partner-auth.ts) now
-- both checks it and actually logs each request.
-- =====================================================================

alter table public.api_keys
  add column rate_limit_per_minute integer not null default 60;
