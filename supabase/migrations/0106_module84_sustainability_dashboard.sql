-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 84: Sustainability Dashboard
--
-- Section 65: "Show customers: number of packages consolidated,
-- packaging volume removed, estimated material reused, estimated
-- shipping-volume reduction, eco-packaging selections. Established
-- forwarders market consolidation partly through reduced packaging
-- and fewer shipments, so sustainability can support the main
-- cost-saving proposition."
--
-- Three of the five named metrics are honestly computable from real,
-- already-existing dimension data (packages.length_cm/width_cm/
-- height_cm, Box's own dimensions via consolidation_jobs.box_id) —
-- no new schema needed for those. Two had no existing data source at
-- all — checked directly before assuming otherwise:
-- package_handling_instructions.packaging_preference (a plain
-- text+check column, not a real Postgres enum, so extending it is a
-- simple change, not an enum-transaction issue) only ever had
-- REMOVE_RETAIL_PACKAGING and PRESERVE_RETAIL_PACKAGING, neither
-- representing an eco choice; nothing anywhere tracked whether
-- packaging material was physically reused. Both gaps are closed with
-- real, if modest, tracking here rather than either fabricating the
-- metric or silently omitting it.
-- =====================================================================

alter table public.package_handling_instructions
  drop constraint if exists package_handling_instructions_packaging_preference_check;

alter table public.package_handling_instructions
  add constraint package_handling_instructions_packaging_preference_check
  check (packaging_preference in ('REMOVE_RETAIL_PACKAGING', 'PRESERVE_RETAIL_PACKAGING', 'ECO_FRIENDLY_PACKAGING'));

alter table public.consolidation_jobs add column reused_packaging_material boolean not null default false;
