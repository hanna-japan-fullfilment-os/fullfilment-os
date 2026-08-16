-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 83 (part 3): adds
-- CONSOLIDATION_JOB to ledger_reference_type in its own migration —
-- same enum-transaction constraint as the other two enum additions in
-- this module. Neither PACKAGE nor SHIPMENT precisely represents a
-- consolidation job (the packing process, which happens before a
-- shipment necessarily exists) — stretching an existing value to fit
-- would be a real mislabeling, not a convenience.
-- =====================================================================

alter type public.ledger_reference_type add value 'CONSOLIDATION_JOB';
