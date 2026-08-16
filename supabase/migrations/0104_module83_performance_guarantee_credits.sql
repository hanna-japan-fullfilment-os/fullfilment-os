-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 83: Performance Guarantee
-- Credits
--
-- Section 64: "When Hanna misses its own processing commitment,
-- automatically issue a small service credit. This does not need to
-- cover carrier or customs delays. It applies only to delays under
-- Hanna's control. That shows accountability and encourages internal
-- operational discipline."
--
-- Directly composes Module 82's real SLA infrastructure rather than
-- building new detection logic — the three commitments Module 82
-- already established as genuinely measurable (detailed inspection,
-- consolidation, claim response) are exactly the ones "under Hanna's
-- control" the document means; package registration and standard
-- photos stay excluded here for the same reason Module 82 excluded
-- them from live status computation: no meaningful timestamp exists
-- to measure a miss against.
--
-- A unique constraint on (operation_type, reference_id) is the real
-- duplicate-prevention mechanism — the same operation can never be
-- credited twice, enforced at the database level, not just checked in
-- application code before insert.
-- =====================================================================

create table public.performance_guarantee_settings (
  operation_type public.sla_operation_type primary key references public.service_level_commitments (operation_type),
  credit_amount_brl numeric(10, 2) not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);

alter table public.performance_guarantee_settings enable row level security;

create policy "performance_guarantee_settings: public read"
  on public.performance_guarantee_settings for select
  using ((select auth.uid()) is not null);

create policy "performance_guarantee_settings: staff write"
  on public.performance_guarantee_settings for all
  using (public.is_staff())
  with check (public.is_staff());

insert into public.performance_guarantee_settings (operation_type, credit_amount_brl) values
  ('DETAILED_INSPECTION', 15.00),
  ('CONSOLIDATION', 15.00),
  ('CLAIM_RESPONSE', 20.00);

create table public.performance_guarantee_credits (
  id uuid primary key default gen_random_uuid(),
  operation_type public.sla_operation_type not null,
  reference_id uuid not null,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  credit_amount_brl numeric(10, 2) not null,
  business_days_elapsed integer not null,
  expected_business_days integer not null,
  created_at timestamptz not null default now(),
  unique (operation_type, reference_id)
);

alter table public.performance_guarantee_credits enable row level security;

create policy "performance_guarantee_credits: customer read own"
  on public.performance_guarantee_credits for select
  using ((select auth.uid()) = customer_id);

create policy "performance_guarantee_credits: staff full access"
  on public.performance_guarantee_credits for all
  using (public.is_staff())
  with check (public.is_staff());

-- No customer-facing INSERT policy — every credit is issued by the
-- application's own detection function (service-role or staff
-- context), never customer-claimed, matching the same "system fact,
-- not customer-editable" boundary used throughout this build.
