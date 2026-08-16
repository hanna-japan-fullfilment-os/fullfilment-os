-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 49: Routine Shopping
--
-- Section 30: "Hanna would source the products, check ingredient
-- compatibility, calculate the total landed cost, consolidate the
-- package and send the complete routine." Genuinely a composition
-- module — sourcing reuses Module 21's entire request/quote/purchase
-- pipeline (a routine step becomes an ordinary personal_shopping_request,
-- just tagged with which routine and step it belongs to), ingredient
-- compatibility reuses Module 48's allergen/fragrance logic, landed
-- cost reuses Module 23's calculator, consolidation reuses Module 22 —
-- nothing here duplicates an already-built engine.
--
-- routine_templates are staff-curated (e.g. "Japanese Skincare Starter
-- Routine") with an explicit step_order, since skincare application
-- order is genuinely meaningful (cleanser before serum before
-- moisturizer before sunscreen) — not just a display convenience.
-- =====================================================================

create table public.routine_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.routine_templates enable row level security;

create policy "routine_templates: public read"
  on public.routine_templates for select
  using ((select auth.uid()) is not null);

create policy "routine_templates: staff write"
  on public.routine_templates for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.routine_template_steps (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.routine_templates (id) on delete cascade,
  step_order integer not null,
  step_name text not null,
  suggested_product_id uuid references public.products (id),
  notes text,
  unique (template_id, step_order)
);

alter table public.routine_template_steps enable row level security;

create policy "routine_template_steps: public read"
  on public.routine_template_steps for select
  using ((select auth.uid()) is not null);

create policy "routine_template_steps: staff write"
  on public.routine_template_steps for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.customer_routines (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  template_id uuid references public.routine_templates (id),
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.customer_routines enable row level security;

create policy "customer_routines: customer full access to own"
  on public.customer_routines for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "customer_routines: staff read all"
  on public.customer_routines for select
  using (public.is_staff());

-- Each routine step becomes an ordinary personal_shopping_request,
-- tagged with which routine and step it belongs to — reusing Module
-- 21's entire request/quote/purchase pipeline rather than a parallel
-- one. Nullable so this doesn't disturb any existing non-routine
-- request.
alter table public.personal_shopping_requests
  add column routine_id uuid references public.customer_routines (id) on delete set null,
  add column routine_step_order integer,
  add column routine_step_name text;
