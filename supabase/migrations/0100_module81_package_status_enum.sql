-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 81 (part 1 of 2): adds the new
-- package_status enum value in its own migration — Postgres cannot
-- use a newly-added enum value in the same transaction that adds it.
-- Applied proactively (Modules 68/69 already applied this same
-- lesson once each this session; Module 45 discovered it originally).
-- =====================================================================

alter type public.package_status add value 'OUT_FOR_SERVICE';
