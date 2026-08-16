-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 33: Pre-Purchase Risk Report
--
-- Section 14 mostly composes Modules 25 (seller risk) and 27 (product
-- restrictions) — its own example narrative is the exact phrasing
-- Module 25 already uses for seller-risk display, which is a strong
-- signal this section was always meant to be the unifying layer, not
-- a third parallel system. Three product flags genuinely don't exist
-- yet: temperature-sensitive, expiring soon, and high-counterfeit-risk
-- category. The last one is deliberately distinct from Module 25's
-- estimated_counterfeit_risk — that's about a specific SELLER's
-- behavior, this is about the PRODUCT CATEGORY's inherent risk
-- (designer bags, limited sneakers, branded electronics) regardless
-- of which seller carries it. Both matter and combine independently.
-- =====================================================================

alter table public.products
  add column is_temperature_sensitive boolean not null default false,
  add column is_perishable boolean not null default false,
  add column is_high_counterfeit_risk_category boolean not null default false;
