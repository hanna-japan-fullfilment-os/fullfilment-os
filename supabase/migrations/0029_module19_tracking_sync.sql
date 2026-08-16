-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 19: Automated Carrier Tracking
-- Sync
--
-- Until now, SHIPPED -> DELIVERED was entirely manual — staff clicked a
-- button by hand (Module 14). This adds the infrastructure for a
-- scheduled job to poll the carrier's tracking API for every shipment
-- currently SHIPPED, and automatically transition to DELIVERED (and
-- record intermediate events) when the carrier reports it.
-- =====================================================================

alter table public.shipments
  add column tracking_events jsonb not null default '[]'::jsonb,
  add column last_tracking_check_at timestamptz;

comment on column public.shipments.tracking_events is
  'Raw event history from the carrier tracking API, newest first — [{status, description, location, occurred_at}, ...]. Informational/display only; the shipments.status enum remains the source of truth for what the rest of the app checks.';
