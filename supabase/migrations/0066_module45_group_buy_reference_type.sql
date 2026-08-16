-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 45 (fix): ledger_reference_type
-- (Module 42) had no value for a group-buy refund — the original
-- migration used 'SHOPPING_REQUEST' as a placeholder, which is
-- semantically wrong. Applied as its own migration since a new enum
-- value generally cannot be used in the same transaction it was added
-- in.
-- =====================================================================

alter type public.ledger_reference_type add value 'GROUP_BUY';
