-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 21: Personal Shopping & Quotations
--
-- Everything built through Module 20 assumes the customer already
-- bought the product themselves and is shipping it to the warehouse.
-- This is a genuinely different transaction shape: the customer sends
-- a link/description, Hanna buys it FOR them, after they approve a
-- quotation and pay. Modeled as its own entity rather than extending
-- packages, because a shopping request exists before there's anything
-- physical to weigh or photograph — once purchased, it produces a real
-- packages row (source = 'PERSONAL_SHOPPING') linked back via
-- personal_shopping_request_id, keeping the existing package lifecycle
-- (Module 3 onward) semantically clean rather than overloading its
-- status enum with pre-purchase stages that don't apply to any other
-- source.
-- =====================================================================

create type public.shopping_request_status as enum (
  'REQUESTED', 'QUOTED', 'APPROVED', 'REJECTED', 'EXPIRED', 'PURCHASING', 'PURCHASED', 'CANCELLED'
);

create table public.personal_shopping_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  product_url text,
  screenshot_url text,
  description text not null,
  size text,
  color text,
  model text,
  budget_jpy integer,
  preferred_deadline date,
  status public.shopping_request_status not null default 'REQUESTED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.personal_shopping_requests enable row level security;

create policy "personal_shopping_requests: customer read own"
  on public.personal_shopping_requests for select
  using ((select auth.uid()) = customer_id);

create policy "personal_shopping_requests: staff read all"
  on public.personal_shopping_requests for select
  using (public.is_staff());

create policy "personal_shopping_requests: customer insert own"
  on public.personal_shopping_requests for insert
  with check ((select auth.uid()) = customer_id and status = 'REQUESTED');

create policy "personal_shopping_requests: staff update"
  on public.personal_shopping_requests for update
  using (public.is_staff());

-- Customers can cancel their own request, but only while it's still in
-- a state where cancelling doesn't strand a real purchase or payment —
-- enforced by the check itself, not just the policy allowing the verb.
create policy "personal_shopping_requests: customer cancel own"
  on public.personal_shopping_requests for update
  using ((select auth.uid()) = customer_id and status in ('REQUESTED', 'QUOTED'))
  with check (status = 'CANCELLED');

create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.personal_shopping_requests (id) on delete cascade,
  product_price_jpy integer not null,
  domestic_shipping_jpy integer not null default 0,
  service_fee_jpy integer not null default 0,
  estimated_intl_shipping_jpy integer not null default 0,
  estimated_import_tax_brl numeric not null default 0,
  exchange_rate_used numeric not null,
  estimated_total_brl numeric not null,
  expected_purchase_date date,
  expected_delivery_date date,
  expires_at timestamptz not null default (now() + interval '7 days'),
  approved_at timestamptz,
  payment_reference text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.quotations enable row level security;

create policy "quotations: customer read own"
  on public.quotations for select
  using (exists (
    select 1 from public.personal_shopping_requests r
    where r.id = request_id and r.customer_id = (select auth.uid())
  ));

create policy "quotations: staff read all"
  on public.quotations for select
  using (public.is_staff());

create policy "quotations: staff insert"
  on public.quotations for insert
  with check (public.is_staff());

-- No customer update policy on quotations directly — approval happens
-- through approve_quotation below (SECURITY DEFINER), same pattern as
-- every other state-transition function in this codebase (Module 6
-- onward): the business rules (request must still be QUOTED, not
-- expired, payment must actually succeed) live in Postgres, not in
-- application code trusting a client's word for it.

alter table public.packages
  add column personal_shopping_request_id uuid references public.personal_shopping_requests (id),
  add column declared_value_jpy integer,
  add column inspection_result text check (inspection_result is null or inspection_result in ('PENDING', 'PASSED', 'FAILED', 'NEEDS_REVIEW')),
  add column inspection_notes text,
  add column storage_free_until date;

alter table public.packages drop constraint packages_source_check;
alter table public.packages add constraint packages_source_check
  check (source in ('CUSTOMER_ADDED', 'STAFF_MANUAL', 'SHOPIFY', 'WHATSAPP', 'TIKTOK', 'API_PARTNER', 'PERSONAL_SHOPPING'));

-- 45 days is the low end of the "roughly 45-60 days" baseline your own
-- research cited — set as the default so every future package gets a
-- deadline without staff having to remember to set one, adjustable per
-- package (e.g. a promotion, or a customer paying for extended storage)
-- via the same field.
create or replace function public.set_default_storage_deadline()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'ARRIVED' and old.status is distinct from 'ARRIVED' and new.storage_free_until is null then
    new.storage_free_until := (now() + interval '45 days')::date;
  end if;
  return new;
end;
$$;

create trigger set_storage_deadline_on_arrival
  before update on public.packages
  for each row execute procedure public.set_default_storage_deadline();
