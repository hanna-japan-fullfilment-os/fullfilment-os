-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 69 (part 1 of 2): adds the new
-- ledger_reference_type enum value in its own migration — Postgres
-- cannot use a newly-added enum value in the same transaction that
-- adds it. Applied proactively this time (Module 68 already applied
-- this same lesson once this session; Module 45 discovered it
-- originally).
-- =====================================================================

alter type public.ledger_reference_type add value 'LIMITED_RELEASE';
