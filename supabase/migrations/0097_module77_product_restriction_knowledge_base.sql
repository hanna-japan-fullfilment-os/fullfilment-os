-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 77: Product Restriction
-- Knowledge Base
--
-- Section 58: "Create a structured database with: product category,
-- ingredients or components, carrier restrictions, destination
-- restrictions, quantity thresholds, required documentation,
-- packaging requirements, allowed shipping methods, prohibited
-- combinations, human-review requirements, source and last
-- verification. The system should block shipment only when a rule is
-- confirmed. Uncertain products should enter review."
--
-- Module 27's carrier_restrictions already covers most of this:
-- source_description, needs_verification, last_reviewed_at,
-- requires_documentation all already existed. prohibited_items — the
-- table that determines ABSOLUTE blocking via text-pattern matching —
-- had none of this at all, a real gap against the document's own
-- "confirmed" language.
--
-- Deliberately NOT reinterpreting the existing needs_verification
-- flag as a blocking gate: every current PROHIBITED-level restriction
-- already has needs_verification = true (checked live before this
-- migration), meaning "route unverified restrictions to review
-- instead of blocking" would silently remove every real safety block
-- currently in effect — a dangerous regression, not a fix. In this
-- codebase needs_verification is consistently a due-diligence
-- freshness marker (the same convention Module 76's landed-cost rules
-- already established: an unverified rule is still USED, just
-- flagged), not a confidence gate on the rule's correctness.
--
-- The document's real "uncertain, needs review" case is about DATA
-- PROVENANCE, not rule confidence: checkProductRestrictions has
-- always taken hazard flags as caller-supplied input with no way to
-- distinguish a real catalog match from a customer's self-reported
-- guess or simply unknown data. That distinction is what's actually
-- missing, and what genuinely deserves a review state.
-- =====================================================================

alter table public.prohibited_items
  add column source_description text,
  add column needs_verification boolean not null default true,
  add column last_reviewed_at date;

alter table public.carrier_restrictions
  add column quantity_threshold_units integer,
  add column packaging_requirements text;
