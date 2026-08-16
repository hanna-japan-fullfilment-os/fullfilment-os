-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 79: Customer Service Memory
--
-- Section 60: "The system should remember operational preferences
-- such as: customer always wants original packaging, customer accepts
-- small cosmetic-box damage, customer collects sealed figures,
-- customer does not want invoices removed, customer prefers DHL when
-- the difference is below R$80, customer needs Portuguese
-- explanations, customer is willing to wait for cheaper shipping.
-- Important decisions should remain visible and editable by the
-- customer."
--
-- Two of the seven examples already existed as real, persistent
-- profile-level fields — profiles.preferred_shipping_priority
-- (CHEAPEST/SAFEST/FASTEST, covers "willing to wait for cheaper
-- shipping") and profiles.language (covers "needs Portuguese
-- explanations") — though checked and confirmed language is itself a
-- dormant field, never actually read anywhere in this build, the same
-- class of gap Module 70 found and fixed with confidenceNotes. Left
-- as a stated, honest gap rather than expanded into a full
-- notification-localization pass, which is a materially larger
-- undertaking than this module's actual scope.
--
-- One row per customer, not a growing log — these are standing
-- defaults, not one-off instructions (that's what Module 39's
-- package_handling_instructions already is, correctly kept separate:
-- a per-package instruction vs. a persistent customer-level default).
-- =====================================================================

create table public.customer_service_memory (
  customer_id uuid primary key references public.profiles (id) on delete cascade,
  wants_original_packaging boolean,
  accepts_minor_cosmetic_damage boolean,
  collects_sealed_items boolean,
  keep_invoices_and_documentation boolean,
  preferred_carrier text,
  carrier_price_threshold_brl numeric(10, 2),
  notes text,
  updated_at timestamptz not null default now()
);

alter table public.customer_service_memory enable row level security;

create policy "customer_service_memory: customer full access to own"
  on public.customer_service_memory for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "customer_service_memory: staff full access"
  on public.customer_service_memory for all
  using (public.is_staff())
  with check (public.is_staff());
