-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 37: Package Digital Twin
--
-- Section 18 asks for a unified package view the customer can inspect
-- before authorizing shipment, explicitly including "chain-of-custody
-- events." Almost everything else this section lists already exists
-- as real, scattered data (weight/dimensions/photos/shelf_location on
-- packages, hazard flags on products, package_inspections from Module
-- 24, a customs-description fallback chain from Module 12) — this
-- module's real job is composing that into one view, not creating new
-- data. receiving_events (Module 5) is the one genuine gap: it's
-- staff-only today, with no customer read policy at all, so a
-- customer literally cannot see their own package's chain of custody.
-- =====================================================================

create policy "receiving_events: customer read own"
  on public.receiving_events for select
  using (
    exists (
      select 1 from public.packages p
      where p.id = package_id and p.customer_id = (select auth.uid())
    )
  );
