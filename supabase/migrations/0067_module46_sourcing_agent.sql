-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 46: Personal Product Sourcing
-- Agent
--
-- Section 27. "The agent continuously checks authorized sources and
-- sends qualified results" — built as a real scheduled job (Vercel
-- Cron, same pattern as Module 19's tracking sync), not a fabricated
-- "always watching" claim. Each cron run re-asks the AI concierge
-- (Module 26/34's real Claude + web search) for every active sourcing
-- request and records/notifies on genuine results.
--
-- "It must not automatically purchase unless the customer has
-- explicitly enabled a budget and approval rule" — the flag is real
-- and customer-settable, but deliberately does NOT trigger unattended
-- purchase execution, matching Module 43's exact same compliance
-- boundary for its wallet auto-approval limit: auto-executing a real
-- purchase without confirmation is a business/compliance decision
-- with real financial risk this build should not silently automate.
-- =====================================================================

create type public.sourcing_request_status as enum ('ACTIVE', 'PAUSED', 'FULFILLED', 'CANCELLED');

create table public.sourcing_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  description text not null,
  max_price_brl numeric(10, 2),
  condition_requirement text,
  status public.sourcing_request_status not null default 'ACTIVE',
  auto_approval_enabled boolean not null default false,
  auto_approval_budget_brl numeric(10, 2),
  last_checked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.sourcing_requests enable row level security;

create policy "sourcing_requests: customer full access to own"
  on public.sourcing_requests for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "sourcing_requests: staff read all"
  on public.sourcing_requests for select
  using (public.is_staff());

create table public.sourcing_request_findings (
  id uuid primary key default gen_random_uuid(),
  sourcing_request_id uuid not null references public.sourcing_requests (id) on delete cascade,
  summary text not null,
  suggestions jsonb not null default '[]'::jsonb,
  notified boolean not null default false,
  found_at timestamptz not null default now()
);

alter table public.sourcing_request_findings enable row level security;

create policy "sourcing_request_findings: customer read own"
  on public.sourcing_request_findings for select
  using (
    exists (
      select 1 from public.sourcing_requests r
      where r.id = sourcing_request_id and r.customer_id = (select auth.uid())
    )
  );

create policy "sourcing_request_findings: staff read all"
  on public.sourcing_request_findings for select
  using (public.is_staff());

-- No customer or staff INSERT policy on findings — every row is
-- written by the cron job's service-role client, which bypasses RLS
-- entirely (same as Module 19's tracking-sync writes), not by a
-- user-facing action.
