-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 5: Receiving Workflow
-- (receiving history / audit log)
--
-- Everything else this module needs — the packages table, staff insert
-- and update policies, photo storage — already exists from Module 3/4.
-- This migration adds only what's new: an append-only log of who did
-- what to which package and when, which is what "receiving history"
-- actually means (current package state already lives on `packages`
-- itself — this is the trail of how it got there).
-- =====================================================================

create table public.receiving_events (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages (id) on delete cascade,
  staff_id uuid not null references public.profiles (id),
  action text not null check (
    action in ('REGISTERED', 'RECEIVED', 'UPDATED', 'NOTIFIED', 'NOTIFY_FAILED')
  ),
  notes text,
  created_at timestamptz not null default now()
);

alter table public.receiving_events enable row level security;

-- Staff can read the full log — that's the point of an audit trail.
create policy "receiving_events: staff read all"
  on public.receiving_events for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- A staff member can only log events under their own name — nobody
-- writes an entry attributing an action to someone else.
create policy "receiving_events: staff insert own"
  on public.receiving_events for insert
  with check (
    staff_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create index receiving_events_package_id_idx on public.receiving_events (package_id);
create index receiving_events_created_at_idx on public.receiving_events (created_at desc);
