-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 24: Inspection & Trust Services
--
-- Module 21 added a flat packages.inspection_result/inspection_notes —
-- fine as a "latest summary," but Section 4 asks for three genuinely
-- different service tiers (Free/Detailed/Premium Video), each with its
-- own checklist, and a package could reasonably be inspected more than
-- once. This adds a proper history table rather than overloading the
-- flat fields; those fields stay as-is and get updated with the latest
-- inspection's outcome whenever one is recorded, so existing UI
-- (customer packages page, staff PackageEditForm) keeps working
-- unchanged.
--
-- The checklist itself is stored as jsonb, not a rigid column per
-- field — the three tiers have genuinely different questions (Free:
-- package count/exterior damage/broad match; Detailed: adds color/
-- size/model confirmation, serial number, expiration, accessory count,
-- power-on test; Premium Video: adds a video) and a fixed-columns
-- schema would either force nullable columns nobody uses for Free-tier
-- rows, or need a new migration every time a tier's checklist grows.
-- =====================================================================

create type public.inspection_tier as enum ('FREE', 'DETAILED', 'PREMIUM_VIDEO');
create type public.inspection_overall_result as enum ('PASSED', 'FAILED', 'NEEDS_REVIEW');

alter table public.packages
  add column requested_inspection_tier public.inspection_tier;

create table public.package_inspections (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages (id) on delete cascade,
  tier public.inspection_tier not null,
  checklist jsonb not null default '{}'::jsonb,
  video_url text,
  overall_result public.inspection_overall_result not null,
  notes text,
  fee_jpy integer not null default 0,
  performed_by uuid references public.profiles (id),
  performed_at timestamptz not null default now()
);

alter table public.package_inspections enable row level security;

create policy "package_inspections: staff read all"
  on public.package_inspections for select
  using (public.is_staff());

create policy "package_inspections: customer read own"
  on public.package_inspections for select
  using (exists (
    select 1 from public.packages p where p.id = package_id and p.customer_id = (select auth.uid())
  ));

create policy "package_inspections: staff insert"
  on public.package_inspections for insert
  with check (public.is_staff());

create or replace function public.sync_package_inspection_summary()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.packages
  set inspection_result = new.overall_result::text,
      inspection_notes = new.notes
  where id = new.package_id;

  return new;
end;
$$;

create trigger sync_inspection_summary_on_insert
  after insert on public.package_inspections
  for each row execute procedure public.sync_package_inspection_summary();
