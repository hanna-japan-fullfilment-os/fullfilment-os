-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 48: Beauty-Specific Purchasing
-- Intelligence
--
-- Section 29. "Because Hanna is connected conceptually to BeautyDNA"
-- — no real external BeautyDNA system exists to integrate with, so
-- this builds the equivalent profile data directly within Hanna's own
-- schema, honestly, rather than fabricating an integration that isn't
-- real.
--
-- Reuses is_cosmetic/is_perfume (Module 17) directly as the
-- "contains fragrance" signal rather than adding a duplicate field.
-- Reuses Module 27's checkProductRestrictions directly for "whether
-- shipping restrictions apply" rather than re-deriving that logic.
--
-- Beauty profile fields on profiles are ordinary customer preference
-- data (skin type, hair type, allergens, fragrance preference) — not
-- a privilege/trust field like membership_tier or
-- wallet_auto_approval_limit_jpy, so no guard trigger is needed here;
-- a customer freely setting their own skin type carries none of the
-- self-escalation risk those other fields did.
-- =====================================================================

alter table public.profiles
  add column skin_type text,
  add column hair_type text,
  add column known_allergens text[],
  add column avoid_fragrance boolean not null default false,
  add column beauty_notes text;

alter table public.products
  add column product_purpose text,
  add column skin_type_suitability text[],
  add column hair_type_suitability text[],
  add column ingredients text[],
  add column allergens text[],
  add column expiration_info text,
  add column is_refillable boolean not null default false;
