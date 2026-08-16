-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 52: Cultural Explanation Cards
--
-- Section 33: "Japanese products often have details that international
-- customers do not understand... This makes the purchase feel more
-- meaningful and helps justify a premium service fee."
--
-- Built as a reusable, staff-curated LIBRARY rather than per-product
-- free text — most of the source document's own categories
-- ("Omamori meanings," "Japanese sizing," "Gift etiquette") are
-- roughly the same explanation regardless of which specific product
-- they're attached to, so a many-to-many link avoids staff re-typing
-- the same explanation across dozens of products. Explanations are
-- written in Portuguese by default, matching the customer base
-- (Brazilian) and the same language choice Module 51's product-story
-- card already made.
-- =====================================================================

create type public.cultural_card_category as enum (
  'OMAMORI_MEANINGS', 'REGIONAL_SPECIALTIES', 'SEASONAL_PACKAGING', 'LIMITED_EDITION_COLLABORATIONS',
  'TRADITIONAL_MATERIALS', 'PRODUCT_USAGE_CONVENTIONS', 'JAPANESE_SIZING', 'COLLECTOR_TERMINOLOGY', 'GIFT_ETIQUETTE'
);

create table public.cultural_explanation_cards (
  id uuid primary key default gen_random_uuid(),
  category public.cultural_card_category not null,
  title text not null,
  explanation_pt text not null,
  explanation_en text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.cultural_explanation_cards enable row level security;

create policy "cultural_explanation_cards: public read"
  on public.cultural_explanation_cards for select
  using ((select auth.uid()) is not null);

create policy "cultural_explanation_cards: staff write"
  on public.cultural_explanation_cards for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.product_cultural_cards (
  product_id uuid not null references public.products (id) on delete cascade,
  card_id uuid not null references public.cultural_explanation_cards (id) on delete cascade,
  primary key (product_id, card_id)
);

alter table public.product_cultural_cards enable row level security;

create policy "product_cultural_cards: public read"
  on public.product_cultural_cards for select
  using ((select auth.uid()) is not null);

create policy "product_cultural_cards: staff write"
  on public.product_cultural_cards for all
  using (public.is_staff())
  with check (public.is_staff());
