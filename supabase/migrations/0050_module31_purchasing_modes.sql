-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 31: Different Purchasing Modes
--
-- Section 12's six modes all use the exact same underlying transaction
-- mechanics Module 21 already built — request, quotation, payment,
-- purchase. What's genuinely different per mode is (a) which
-- additional structured details staff need to execute it (an auction
-- needs a max bid and shipping ceiling; a store visit needs a
-- location; a reservation needs a release date) and (b) how much work
-- it takes, which the source document itself says should map to a
-- different fee — already handled by quotations.service_fee_jpy being
-- staff-set per request, no schema change needed there.
--
-- mode_details is jsonb, not per-mode columns, for the same reason
-- package_inspections.checklist is jsonb (Module 24): the modes have
-- genuinely different questions, and a fixed-columns schema would
-- force unused nullable columns on every mode that doesn't need them.
-- =====================================================================

create type public.purchase_mode as enum (
  'BUY_FOR_ME', 'FIND_FOR_ME', 'NEGOTIATE_FOR_ME', 'BID_FOR_ME', 'VISIT_STORE_FOR_ME', 'RESERVE_FOR_ME'
);

alter table public.personal_shopping_requests
  add column purchase_mode public.purchase_mode not null default 'BUY_FOR_ME',
  add column mode_details jsonb not null default '{}'::jsonb;

comment on column public.personal_shopping_requests.mode_details is
  'Mode-specific structured fields, shape depends on purchase_mode. BID_FOR_ME: {maxBidJpy, autoBidAuthorized, shippingCostCeilingJpy, requiredCondition, allowSimilarListing}. VISIT_STORE_FOR_ME: {storeName, storeLocation, eventDetails}. RESERVE_FOR_ME: {releaseDate, lotteryEntryRequired, backupChoice}. BUY_FOR_ME/FIND_FOR_ME/NEGOTIATE_FOR_ME: existing request fields (description, productUrl, budgetJpy) are sufficient, mode_details stays empty.';
