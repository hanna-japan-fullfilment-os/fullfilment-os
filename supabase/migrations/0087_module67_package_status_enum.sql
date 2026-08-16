-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 67 (part 1 of 2): adds the new
-- package_status enum value in its own migration. Postgres cannot use
-- a newly-added enum value in the same transaction that adds it — the
-- exact lesson Module 45 already learned once this session (see its
-- own 0066 migration) and worth applying here without needing to
-- rediscover it via a failed apply.
-- =====================================================================

alter type public.package_status add value 'PICKED_UP_LOCALLY';
