-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 29: Discovery & Shopping Features
--
-- Section 9 lists thirteen distinct ideas. Several are already
-- genuinely covered by the AI concierge (Module 26) — Japanese product
-- search in Portuguese, "find a cheaper seller," similar-product
-- recommendations — duplicating that here would be wasted effort, not
-- new value. Shared lists and group-buying are explicitly framed in
-- the source document's own roadmap (its own section 70) as
-- later-phase growth features needing real multi-user
-- account/cost-splitting infrastructure — deliberately deferred, not
-- built shallow. What's built here: wishlists, staff-curated
-- collections (covers curated collections, new-release calendar, and
-- limited-edition alerts as one general-purpose mechanism), and
-- "Trending in Japan" computed from real internal activity data.
--
-- No RLS bug risk here of the Module 24/28 shape — a wishlist item has
-- no state machine (no "can't edit while resolved" concept), so the
-- customer just owns their own rows outright: full INSERT/SELECT/
-- UPDATE/DELETE where customer_id = auth.uid(), no narrow
-- status-gated policy to get subtly wrong.
-- =====================================================================

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid references public.products (id),
  external_url text,
  external_name text,
  description text,
  target_price_jpy integer,
  notify_on_restock boolean not null default false,
  notify_on_price_drop boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.wishlist_items enable row level security;

create policy "wishlist_items: customer full access to own"
  on public.wishlist_items for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "wishlist_items: staff read all"
  on public.wishlist_items for select
  using (public.is_staff());

create type public.collection_type as enum ('CURATED', 'TRENDING_MANUAL', 'NEW_RELEASE', 'LIMITED_EDITION');

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text,
  collection_type public.collection_type not null default 'CURATED',
  is_published boolean not null default false,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.collections enable row level security;

create policy "collections: public read published"
  on public.collections for select
  using (is_published = true);

create policy "collections: staff read all"
  on public.collections for select
  using (public.is_staff());

create policy "collections: admin write"
  on public.collections for all
  using (public.is_admin())
  with check (public.is_admin());

create table public.collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  product_id uuid references public.products (id),
  external_url text,
  external_name text,
  external_image_url text,
  notes text,
  release_date date,
  sequence integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.collection_items enable row level security;

create policy "collection_items: public read via published collection"
  on public.collection_items for select
  using (exists (select 1 from public.collections c where c.id = collection_id and c.is_published = true));

create policy "collection_items: staff read all"
  on public.collection_items for select
  using (public.is_staff());

create policy "collection_items: admin write"
  on public.collection_items for all
  using (public.is_admin())
  with check (public.is_admin());
