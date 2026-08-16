-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 54: Delay Explanation and Recovery
--
-- Section 35: "When something is late, do not only change the
-- estimated date. Explain: which stage is delayed, why, who currently
-- controls the package, what Hanna has done, what action is
-- available, new estimated date, whether compensation may apply."
--
-- "Why" and "what Hanna has done" are inherently human judgment calls
-- — a real person actually contacted the seller, or didn't — not
-- something to fabricate or infer. This module splits cleanly in two:
-- a detection function that finds genuinely overdue items by
-- comparing real dates already in the schema (Module 21's
-- expected_purchase_date, Module 53's own delivery estimates) against
-- today, surfaced to staff as a review queue; and a staff-authored
-- notice log for the actual explanation once a human has looked at
-- it. Reuses Module 42's ledger_reference_type enum for consistency
-- rather than inventing a fourth spelling of "which kind of thing
-- this refers to."
-- =====================================================================

create type public.delay_notice_status as enum ('ACTIVE', 'RESOLVED');

create table public.delay_notices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  reference_type public.ledger_reference_type not null,
  reference_id uuid not null,
  stage text not null,
  reason text not null,
  who_currently_controls text not null,
  what_hanna_has_done text not null,
  what_action_is_available text not null,
  new_estimated_date date,
  compensation_may_apply boolean not null default false,
  compensation_note text,
  status public.delay_notice_status not null default 'ACTIVE',
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

alter table public.delay_notices enable row level security;

create policy "delay_notices: customer read own"
  on public.delay_notices for select
  using ((select auth.uid()) = customer_id);

create policy "delay_notices: staff full access"
  on public.delay_notices for all
  using (public.is_staff())
  with check (public.is_staff());
