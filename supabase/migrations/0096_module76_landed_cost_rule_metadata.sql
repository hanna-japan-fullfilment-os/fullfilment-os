-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 76: Versioned Landed-Cost Engine
--
-- Section 57: "Your engine should store: rule version, effective date,
-- destination state, shipment type, carrier type, currency rate,
-- customs value basis, tax assumptions, source used, last review
-- date." Module 23's landed_cost_rules table was already built with
-- most of this checklist — rule_version, effective_date,
-- destination_state, shipment_type, import_tax_percent/icms_percent
-- (the tax assumptions), source_description/source_url (even richer
-- than asked — both a description and a URL), and last_reviewed_at
-- all already existed. This migration adds exactly the three real
-- gaps found by auditing the existing schema against the document's
-- checklist field by field, not a rebuild:
--
-- carrier_type — genuinely absent; different carriers can have
-- different customs value handling in reality. Nullable, matching
-- destination_state's own existing "applies to all" wildcard pattern.
--
-- currency_rate_basis / customs_value_basis — the document asks the
-- RULE to document which methodology it assumes (e.g. "PTAX average"
-- or "product value only, FOB"), which is distinct from the live
-- numeric exchange rate calculateLandedCost already fetches
-- separately via getJpyToBrlRate(). Storing the methodology as real
-- rule metadata, not the live number, since the live number changes
-- constantly and isn't what makes a rule version distinct.
-- =====================================================================

alter table public.landed_cost_rules
  add column carrier_type text,
  add column currency_rate_basis text,
  add column customs_value_basis text;
