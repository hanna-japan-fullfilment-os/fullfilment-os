-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 72: Operational Features
-- Customers Will Not See Directly (Warehouse Stations)
--
-- Section 53: "The customer experience will fail unless the warehouse
-- has good internal tools." Four named stations (receiving,
-- inspection, consolidation, shipping) — all four already have
-- dedicated staff pages built across earlier modules (inventory,
-- inspect, packing, shipments). This module audits each against the
-- document's own specific checklist and fills the real gaps found,
-- rather than rebuilding what already exists.
--
-- Receiving station's two real gaps: no warehouse_location field
-- exists anywhere, and receivePackage() requires a customerId
-- upfront — meaning a genuinely unidentified package (no tracking
-- match, no customer match at all) isn't representable in the
-- current data model. Making packages.customer_id nullable to fully
-- solve that would touch a column referenced in 49 migration files'
-- worth of RLS policies and services — too invasive and risky to
-- attempt this late in the build. identification_uncertain is the
-- honest, safe alternative: staff assign their best-guess customer
-- but flag it for review rather than claiming false certainty — a
-- real, stated scope boundary, not a silent gap.
-- =====================================================================

alter table public.packages
  add column warehouse_location text,
  add column identification_uncertain boolean not null default false;

-- Shipping station's one genuine gap against Section 53's checklist:
-- no "final evidence photographs" field exists anywhere on shipments.
-- Label, packing slip, tracking number, and customs declaration
-- (Module 8) already exist for real — this is the only missing piece.
-- An array, not a single column like packages.photo_url, since
-- multiple photos at shipping time is realistic: packed contents, the
-- sealed box, the label affixed.
alter table public.shipments add column final_evidence_photo_urls text[];
