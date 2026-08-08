-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 8: Product / Item Database
--
-- Unlike Module 7's boxes (admin-only catalog), products are meant to
-- grow organically — staff add an item the first time they see it
-- during receiving, and it's there to match against next time. So
-- WAREHOUSE staff get insert/update here too, not just ADMIN. Deletion
-- stays admin-only since removing a product out from under packages
-- that reference it is a more consequential mistake than adding a
-- duplicate.
-- =====================================================================

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  hs_code text,
  customs_description text,
  length_cm numeric,
  width_cm numeric,
  height_cm numeric,
  weight_g integer,
  fragile boolean not null default false,
  country_of_origin text,
  declared_value_jpy_default integer,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;

create policy "products: staff read all"
  on public.products for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "products: staff insert"
  on public.products for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "products: staff update"
  on public.products for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "products: admin delete"
  on public.products for delete
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

-- Trigram index for fuzzy name matching (matchProductByName) — plain
-- ilike '%term%' can't use a btree index, but pg_trgm's GIN index makes
-- that fast even as the catalog grows into the thousands.
create extension if not exists pg_trgm;

create index products_name_idx on public.products using gin (name gin_trgm_ops);

-- ---------------------------------------------------------------------
-- Link packages to a matched product. Nullable — most packages won't
-- have a match until staff link one, and plenty never will.
-- ---------------------------------------------------------------------
alter table public.packages
  add column product_id uuid references public.products (id) on delete set null;

create index packages_product_id_idx on public.packages (product_id);
