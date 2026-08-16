-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 59: Unboxing Evidence
--
-- Section 40: "For expensive or sensitive items, record the opening
-- of the seller's package... This protects both Hanna and the
-- customer during disputes." Composes with Module 24's inspection
-- system (an unboxing record can optionally link to the inspection it
-- was captured during) and reuses Module 24's existing
-- inspection-media storage bucket directly rather than creating a
-- duplicate — same staff-documenting-what-they-observed content, same
-- bucket.
--
-- A dedicated itemized table, not an extension of package_inspections'
-- own JSONB checklist, because the source document's own list is
-- specific and structured (eight named evidence types, each wanting
-- its own real media), and a package can accumulate unboxing evidence
-- independent of whether a formal paid inspection tier was ever
-- requested — the "for expensive or sensitive items" framing suggests
-- this is often staff's own judgment call, not only triggered by a
-- customer's inspection tier choice.
-- =====================================================================

create type public.unboxing_evidence_type as enum (
  'PACKAGE_CONDITION_BEFORE_OPENING', 'SHIPPING_LABEL', 'CONTINUOUS_OPENING_VIDEO', 'CONTENTS',
  'SERIAL_NUMBERS', 'VISIBLE_DAMAGE', 'ACCESSORIES', 'PACKING_SLIP'
);
create type public.unboxing_record_status as enum ('IN_PROGRESS', 'COMPLETE');

create table public.unboxing_evidence_records (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages (id) on delete cascade,
  inspection_id uuid references public.package_inspections (id),
  status public.unboxing_record_status not null default 'IN_PROGRESS',
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.unboxing_evidence_records enable row level security;

create policy "unboxing_evidence_records: customer read own"
  on public.unboxing_evidence_records for select
  using (
    exists (
      select 1 from public.packages p
      where p.id = package_id and p.customer_id = (select auth.uid())
    )
  );

create policy "unboxing_evidence_records: staff full access"
  on public.unboxing_evidence_records for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.unboxing_evidence_items (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.unboxing_evidence_records (id) on delete cascade,
  evidence_type public.unboxing_evidence_type not null,
  media_url text,
  notes text,
  captured_at timestamptz not null default now(),
  unique (record_id, evidence_type)
);

alter table public.unboxing_evidence_items enable row level security;

create policy "unboxing_evidence_items: customer read own"
  on public.unboxing_evidence_items for select
  using (
    exists (
      select 1 from public.unboxing_evidence_records r
      join public.packages p on p.id = r.package_id
      where r.id = record_id and p.customer_id = (select auth.uid())
    )
  );

create policy "unboxing_evidence_items: staff full access"
  on public.unboxing_evidence_items for all
  using (public.is_staff())
  with check (public.is_staff());
