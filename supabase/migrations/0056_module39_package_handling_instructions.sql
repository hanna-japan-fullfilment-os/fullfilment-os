-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 39: Product-Level Consolidation
-- Rules
--
-- Section 20's twelve per-item instructions. Deliberately distinct
-- from the existing was_opened/retail_box_removed/bubble_wrap_added
-- columns on packages — those are staff-recorded FACTS about what
-- already happened (Module 4/18); this is the customer's own
-- INSTRUCTION about what they want to happen, set before packing.
--
-- customer_id is denormalized directly onto this table rather than
-- relying on a join to packages.customer_id for the RLS check — same
-- pattern as wishlist_items (Module 29): no state machine, no
-- status-gated policy that could get subtly wrong the way Module 24's
-- did. A customer just owns their own instruction rows outright.
--
-- "Return to seller" is deliberately NOT a standalone action here —
-- it's a flag the customer can set to signal intent, with the actual
-- return process going through Module 28's existing claims system
-- (claim_type = RETURN_TO_SELLER) rather than a second parallel
-- return mechanism.
-- =====================================================================

create table public.package_handling_instructions (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null unique references public.packages (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  hold_for_future_shipment boolean not null default false,
  packaging_preference text check (packaging_preference in ('REMOVE_RETAIL_PACKAGING', 'PRESERVE_RETAIL_PACKAGING')),
  add_extra_protection boolean not null default false,
  photograph_before_packing boolean not null default false,
  do_not_open boolean not null default false,
  separate_from_other_products boolean not null default false,
  wants_return_to_seller boolean not null default false,
  dispose_unwanted_inserts boolean not null default false,
  remove_invoices_promotional_material boolean not null default false,
  requests_quantity_split boolean not null default false,
  notes text,
  updated_at timestamptz not null default now()
);

alter table public.package_handling_instructions enable row level security;

create policy "package_handling_instructions: customer full access to own"
  on public.package_handling_instructions for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "package_handling_instructions: staff read all"
  on public.package_handling_instructions for select
  using (public.is_staff());

create or replace function public.set_handling_instructions_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger package_handling_instructions_updated_at
  before update on public.package_handling_instructions
  for each row execute procedure public.set_handling_instructions_updated_at();
