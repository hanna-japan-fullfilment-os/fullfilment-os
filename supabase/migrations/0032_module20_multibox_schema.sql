-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 20: Multi-Box Shipments
--
-- Scoped in Module 19's README section, built now. The old model was
-- one box per job/shipment (consolidation_jobs.box_id,
-- shipments.box_id) — this replaces that with proper one-to-many
-- tables. The old columns are left in place (nullable, unused going
-- forward) rather than dropped — no destructive migration, and any
-- historical single-box job/shipment stays queryable through them if
-- one ever existed. Every reader (create_shipment_draft,
-- computeBillableWeightG, label generation) is updated to read from
-- the new tables instead.
--
-- Design decision: this tracks boxes and their weights per
-- job/shipment, NOT which specific package is in which specific box.
-- Customs declarations are already organized by package (Module 12),
-- not box, and stay that way — nothing about customs correctness
-- depends on knowing package-to-box assignment. What DOES need
-- multiple boxes: shipping cost (weight/dimensional weight summed
-- across boxes) and label count (one label per physical box).
-- =====================================================================

create table public.job_boxes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.consolidation_jobs (id) on delete cascade,
  box_id uuid not null references public.boxes (id),
  sequence integer not null,
  actual_weight_kg numeric not null check (actual_weight_kg > 0),
  created_at timestamptz not null default now(),
  unique (job_id, sequence)
);

alter table public.job_boxes enable row level security;

create policy "job_boxes: staff read all"
  on public.job_boxes for select
  using (public.is_staff());

create policy "job_boxes: customer read own"
  on public.job_boxes for select
  using (exists (select 1 from public.consolidation_jobs j where j.id = job_id and j.customer_id = (select auth.uid())));

-- No direct write policies — same pattern as consolidation_job_packages
-- (Module 6) and shipments itself: only written by the
-- confirm_packing SECURITY DEFINER function below, never directly.

create table public.shipment_boxes (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  box_id uuid not null references public.boxes (id),
  sequence integer not null,
  actual_weight_kg numeric not null,
  dimensional_weight_g integer,
  tracking_number text,
  created_at timestamptz not null default now(),
  unique (shipment_id, sequence)
);

alter table public.shipment_boxes enable row level security;

create policy "shipment_boxes: staff read all"
  on public.shipment_boxes for select
  using (public.is_staff());

create policy "shipment_boxes: customer read own"
  on public.shipment_boxes for select
  using (exists (select 1 from public.shipments s where s.id = shipment_id and s.customer_id = (select auth.uid())));

alter table public.shipments
  add column box_count integer not null default 1;
