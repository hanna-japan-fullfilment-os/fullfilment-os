-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 57: Human Handoff with Full
-- Context
--
-- Section 38: "When AI cannot resolve an issue, the human agent
-- should receive: customer information, order history, current
-- package, previous messages, detected issue, suggested actions,
-- relevant deadlines, customer's preferred resolution. Customers
-- should not need to explain everything again."
--
-- Deliberately minimal new schema — this table only records WHAT
-- triggered a handoff and WHAT the customer said they want; the full
-- context package (order history, messages, deadlines) is assembled
-- live at read time from data that already exists across this
-- codebase (personal_shopping_requests, whatsapp_messages, packages,
-- quotations), not duplicated into a new snapshot table that could go
-- stale. reference_type/reference_id are nullable and reuse Module
-- 42's ledger_reference_type — a handoff doesn't always tie to one
-- specific item (a general WhatsApp question has none), so this isn't
-- forced.
-- =====================================================================

create type public.handoff_status as enum ('OPEN', 'IN_PROGRESS', 'RESOLVED');
create type public.handoff_trigger_source as enum ('WHATSAPP', 'MANUAL', 'CLAIM', 'DELAY');

create table public.support_handoffs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  trigger_source public.handoff_trigger_source not null,
  reference_type public.ledger_reference_type,
  reference_id uuid,
  detected_issue text not null,
  customer_preferred_resolution text,
  status public.handoff_status not null default 'OPEN',
  assigned_to uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

alter table public.support_handoffs enable row level security;

create policy "support_handoffs: customer read own"
  on public.support_handoffs for select
  using ((select auth.uid()) = customer_id);

create policy "support_handoffs: staff full access"
  on public.support_handoffs for all
  using (public.is_staff())
  with check (public.is_staff());
