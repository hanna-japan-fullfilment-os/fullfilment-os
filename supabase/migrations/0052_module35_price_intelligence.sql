-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 35: Price Intelligence
--
-- Section 16 asks for "typical price," "lowest observed price," and
-- "recent availability" — all of which require genuine historical
-- data, not a snapshot. This build has no live feed into Japanese
-- marketplace price history, so rather than fabricate trend numbers
-- (the same call made for "Trending in Japan," Module 29), this
-- records REAL prices as Hanna's own systems actually encounter them
-- — every quotation, every AI concierge search result — building
-- genuine history over time instead of pretending to have data this
-- build doesn't have.
--
-- "Expected resale value in Brazil" is a different problem: this
-- build has no access to Brazilian marketplace data at all, live or
-- historical. brazil_reference_prices is staff-entered manual
-- research, same honesty posture as landed_cost_rules and
-- carrier_restrictions — a real number only once someone has actually
-- looked it up, never fabricated, always dated so staleness is
-- visible.
-- =====================================================================

create type public.price_observation_source as enum (
  'QUOTATION', 'CONCIERGE_SEARCH', 'PACKAGE_DECLARED_VALUE', 'MANUAL_STAFF_ENTRY'
);

create table public.price_observations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products (id),
  product_name text not null,
  source public.price_observation_source not null,
  price_jpy integer not null,
  source_reference text,
  recorded_by uuid references public.profiles (id),
  observed_at timestamptz not null default now()
);

create index price_observations_product_id_idx on public.price_observations (product_id);
create index price_observations_product_name_idx on public.price_observations (lower(product_name));

alter table public.price_observations enable row level security;

create policy "price_observations: staff read all"
  on public.price_observations for select
  using (public.is_staff());

-- Any authenticated user's action can generate an observation (e.g. a
-- customer's own concierge search, a staff-created quotation) — this
-- is Hanna's own system recording what it saw, not a customer editing
-- a price record, so any authenticated insert is fine; there's no
-- privileged field here the way membership_tier was (Module 30).
create policy "price_observations: authenticated insert"
  on public.price_observations for insert
  with check ((select auth.uid()) is not null);

create table public.brazil_reference_prices (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products (id),
  product_name text not null,
  price_brl_low numeric(10, 2) not null,
  price_brl_high numeric(10, 2) not null,
  source_description text,
  recorded_by uuid references public.profiles (id),
  last_reviewed_at date not null default current_date,
  created_at timestamptz not null default now()
);

create index brazil_reference_prices_product_id_idx on public.brazil_reference_prices (product_id);
create index brazil_reference_prices_product_name_idx on public.brazil_reference_prices (lower(product_name));

alter table public.brazil_reference_prices enable row level security;

create policy "brazil_reference_prices: staff read all"
  on public.brazil_reference_prices for select
  using (public.is_staff());

create policy "brazil_reference_prices: admin write"
  on public.brazil_reference_prices for all
  using (public.is_admin())
  with check (public.is_admin());
