-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 12: Customs Declaration Generator
--
-- Two tables: the declarations themselves, and a small admin-managed
-- lookup for the CN22/CN23 value threshold, since that varies by
-- destination country and must not be hardcoded per the spec.
-- =====================================================================

create type public.customs_form_type as enum ('CN22', 'CN23');

create table public.customs_declarations (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null unique references public.shipments (id) on delete cascade,
  form_type public.customs_form_type not null,
  total_value_jpy integer not null,
  line_items jsonb not null,
  needs_manual_review boolean not null default false,
  generated_by uuid references public.profiles (id),
  generated_at timestamptz not null default now()
);

alter table public.customs_declarations enable row level security;

create policy "customs_declarations: staff read all"
  on public.customs_declarations for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- Customers can see what's being declared for their own shipment —
-- this is their package's customs paperwork, transparency is reasonable.
create policy "customs_declarations: customer read own"
  on public.customs_declarations for select
  using (
    exists (
      select 1 from public.shipments s
      where s.id = shipment_id and s.customer_id = auth.uid()
    )
  );

create policy "customs_declarations: staff insert"
  on public.customs_declarations for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "customs_declarations: staff update"
  on public.customs_declarations for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- ---------------------------------------------------------------------
-- CN22 vs CN23 threshold: some countries require the more detailed
-- CN23 form above a certain declared value, and that value differs by
-- destination. A row with destination_country = 'DEFAULT' is the
-- fallback used when no country-specific row exists.
-- ---------------------------------------------------------------------
create table public.customs_form_thresholds (
  id uuid primary key default gen_random_uuid(),
  destination_country text not null unique,
  cn23_threshold_jpy integer not null check (cn23_threshold_jpy >= 0),
  created_at timestamptz not null default now()
);

alter table public.customs_form_thresholds enable row level security;

create policy "customs_form_thresholds: staff read all"
  on public.customs_form_thresholds for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "customs_form_thresholds: admin insert"
  on public.customs_form_thresholds for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "customs_form_thresholds: admin update"
  on public.customs_form_thresholds for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "customs_form_thresholds: admin delete"
  on public.customs_form_thresholds for delete
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

-- A single DEFAULT row so lookups never come back completely empty.
-- Real per-country values should be added as they're confirmed against
-- each destination's actual customs rules.
insert into public.customs_form_thresholds (destination_country, cn23_threshold_jpy) values
  ('DEFAULT', 20000),
  ('Brazil', 20000);
