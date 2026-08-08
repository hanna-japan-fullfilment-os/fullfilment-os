-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 17: Complete Customs/Shipping
-- Data Model
--
-- A field-by-field audit against a real CN22/CN23 + carrier manifest
-- data model surfaced real gaps. This migration closes the ones with a
-- clear, well-defined shape. A few (multi-box shipments, storage fee
-- billing logic) are flagged in the README as separate, larger features
-- rather than bolted on here — they need their own design, not just a
-- column.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Recipient — profiles gets the fields a real customs form needs
-- that a warehouse address alone doesn't.
-- ---------------------------------------------------------------------
alter table public.profiles
  add column company text,
  add column address_line2 text,
  add column building_apartment text,
  add column state_province text;

-- ---------------------------------------------------------------------
-- 2. Sender — was a hardcoded constant (src/lib/warehouse-address.ts).
-- Real gap: editing it required a code change and redeploy. Now a real,
-- admin-editable table. Single row for now (one warehouse facility);
-- structured this way so a second facility later is a new row, not a
-- schema change.
-- ---------------------------------------------------------------------
create table public.warehouse_facilities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text,
  contact_name text,
  phone text,
  email text,
  address_line1 text not null,
  address_line2 text,
  city text not null,
  postal_code text not null,
  country text not null default 'Japan',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.warehouse_facilities enable row level security;

create policy "warehouse_facilities: staff read all"
  on public.warehouse_facilities for select
  using (public.is_staff());

create policy "warehouse_facilities: admin write"
  on public.warehouse_facilities for all
  using (public.is_admin())
  with check (public.is_admin());

-- Seed with the values that used to be hardcoded, so nothing breaks —
-- update these to your real facility details from /admin/settings.
insert into public.warehouse_facilities (name, address_line1, address_line2, city, postal_code, country, phone, is_default)
values ('Hanna Japan Warehouse', '1-2-3 Higashi-Shinagawa', 'Shinagawa-ku', 'Tokyo', '140-0002', 'Japan', '+81-3-0000-0000', true);

-- ---------------------------------------------------------------------
-- 3. Shipment Information — number of boxes intentionally NOT added
-- here. The current model is one box per shipment by design
-- (shipments.box_id is a single FK) — supporting real multi-box
-- shipments is a bigger change (a shipment_boxes join table, splitting
-- weight/value across boxes) that deserves its own migration, not a
-- bolted-on counter that doesn't reflect how the rest of the schema
-- works. Flagged in the README.
-- ---------------------------------------------------------------------
alter table public.shipments
  add column insurance_amount_jpy integer,
  add column signature_required boolean not null default false,
  add column currency text not null default 'JPY';

create type public.customs_purpose as enum (
  'SALE_OF_GOODS', 'GIFT', 'SAMPLE', 'RETURNED_GOODS', 'COMMERCIAL', 'DOCUMENTS', 'PERSONAL_EFFECTS'
);

alter table public.shipments
  add column customs_purpose public.customs_purpose not null default 'SALE_OF_GOODS';

-- ---------------------------------------------------------------------
-- 4. Parcel Information — empty box weight and dimensional weight.
-- Dimensional weight matters for real billing accuracy: DHL/FedEx (and
-- increasingly others) bill on whichever is higher, actual or
-- dimensional. Stored, not just computed on the fly, since it should
-- reflect the ACTUAL box used at packing time (Module 9), not a
-- recomputation from catalog defaults later.
-- ---------------------------------------------------------------------
alter table public.shipments
  add column empty_box_weight_g integer,
  add column dimensional_weight_g integer;

-- ---------------------------------------------------------------------
-- 5. Customs Declaration line items — quantity and unit value. This
-- changes the JSONB SHAPE inside customs_declarations.line_items, not
-- the column itself (it's already jsonb) — buildCustomsDeclaration
-- (TypeScript) is updated to populate these fields; existing rows with
-- the old shape still parse fine (extra fields just come back
-- undefined), no backfill needed since this is a generate-on-demand
-- declaration, not permanent historical record.
-- ---------------------------------------------------------------------
-- (schema note only — no DDL needed for a jsonb column's internal shape)

-- ---------------------------------------------------------------------
-- 6 & 7. Product Database + structured Shipping Restrictions. The
-- restriction flags are a real upgrade over the free-text
-- prohibited_items pattern matching — a structured boolean is checkable
-- and reportable in a way a substring match against a description isn't.
-- prohibited_items stays too (different job: per-DESTINATION rules,
-- e.g. "no perfume to Brazil" — these flags are per-PRODUCT facts).
-- ---------------------------------------------------------------------
alter table public.products
  add column sku text,
  add column barcode text,
  add column brand text,
  add column contains_battery boolean not null default false,
  add column battery_type text,
  add column is_food boolean not null default false,
  add column is_cosmetic boolean not null default false,
  add column is_liquid boolean not null default false,
  add column is_aerosol boolean not null default false,
  add column is_alcohol boolean not null default false,
  add column is_perfume boolean not null default false,
  add column is_plant_product boolean not null default false,
  add column is_animal_product boolean not null default false,
  add column contains_magnet boolean not null default false,
  add column is_dangerous_goods boolean not null default false,
  add column dangerous_goods_class text;

create unique index products_sku_idx on public.products (sku) where sku is not null;

-- ---------------------------------------------------------------------
-- 9. Tax Information — CPF (Brazil) already existed. Generalized
-- alongside it, not replacing it, since the customer form and Shopify
-- webhook already depend on the `cpf` column specifically. A generic
-- pair covers CNPJ/VAT/EORI/other without a schema change per country.
-- ---------------------------------------------------------------------
alter table public.profiles
  add column tax_id text,
  add column tax_id_type text check (tax_id_type is null or tax_id_type in ('CNPJ', 'VAT', 'EORI', 'NATIONAL_ID', 'OTHER'));

-- ---------------------------------------------------------------------
-- 10. Internal Warehouse Fields
-- ---------------------------------------------------------------------
alter table public.packages
  add column shelf_location text,
  add column inspection_photo_url text,
  add column was_opened boolean not null default false,
  add column was_repacked boolean not null default false,
  add column retail_box_removed boolean not null default false,
  add column bubble_wrap_added boolean not null default false,
  add column storage_fee_jpy integer not null default 0;

-- ---------------------------------------------------------------------
-- Customs Description Library — durable mapping from HOWEVER a
-- customer or staff member phrased something (their own words, not the
-- catalog's official name) to the canonical product. matchProductByName
-- already does fuzzy search against products.name; this makes that
-- search smarter over time by also matching against every alias
-- ever recorded, and lets staff save a new alias in one click when they
-- link a product to a package under an unfamiliar name.
-- ---------------------------------------------------------------------
create table public.product_aliases (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  alias_text text not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.product_aliases enable row level security;

create policy "product_aliases: staff read all"
  on public.product_aliases for select
  using (public.is_staff());

create policy "product_aliases: staff insert"
  on public.product_aliases for insert
  with check (public.is_staff());

create extension if not exists pg_trgm;
create index product_aliases_text_idx on public.product_aliases using gin (alias_text gin_trgm_ops);
create unique index product_aliases_unique_idx on public.product_aliases (product_id, lower(alias_text));
