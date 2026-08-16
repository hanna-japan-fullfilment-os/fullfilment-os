-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 28: Returns & Problem-Resolution
-- Center
--
-- Section 8's nine claim types, and the five things the dashboard must
-- show: evidence collected, deadlines, fees, actions taken, refund
-- status. Designed specifically to avoid the RLS bug category from
-- Module 24 (a narrow customer UPDATE policy that silently no-opped):
-- customers here only ever INSERT — a new claim, or evidence on a
-- claim they own — never UPDATE an existing claims row directly. Every
-- status transition, refund decision, and timeline event is staff-only
-- via the same broad is_staff() policy already used safely elsewhere
-- in this codebase (boxes, shipping rates, landed-cost rules), not a
-- new narrow policy that could have the same silent-failure shape.
-- =====================================================================

create type public.claim_type as enum (
  'INCORRECT_ITEM', 'DAMAGED_PRODUCT', 'MISSING_ACCESSORY', 'SELLER_CANCELLATION',
  'MARKETPLACE_DISPUTE', 'RETURN_TO_SELLER', 'INTERNATIONAL_SHIPPING_CLAIM',
  'LOST_PACKAGE', 'CUSTOMS_DOCUMENTATION_PROBLEM'
);

create type public.claim_status as enum (
  'OPEN', 'EVIDENCE_NEEDED', 'UNDER_REVIEW', 'AWAITING_THIRD_PARTY', 'RESOLVED', 'REJECTED', 'CLOSED'
);

create type public.claim_refund_status as enum ('NOT_APPLICABLE', 'PENDING', 'APPROVED', 'PAID', 'DENIED');

create table public.claims (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id),
  package_id uuid references public.packages (id),
  shipment_id uuid references public.shipments (id),
  claim_type public.claim_type not null,
  status public.claim_status not null default 'OPEN',
  description text not null,
  requested_resolution text,
  deadline date,
  fee_jpy integer not null default 0,
  refund_amount_jpy integer,
  refund_status public.claim_refund_status not null default 'NOT_APPLICABLE',
  resolution_notes text,
  assigned_to uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

alter table public.claims enable row level security;

create policy "claims: customer read own"
  on public.claims for select
  using ((select auth.uid()) = customer_id);

create policy "claims: staff read all"
  on public.claims for select
  using (public.is_staff());

create policy "claims: customer insert own"
  on public.claims for insert
  with check ((select auth.uid()) = customer_id and status = 'OPEN');

create policy "claims: staff update all"
  on public.claims for update
  using (public.is_staff())
  with check (public.is_staff());

create table public.claim_evidence (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete cascade,
  uploaded_by uuid references public.profiles (id),
  file_url text not null,
  file_type text,
  description text,
  created_at timestamptz not null default now()
);

alter table public.claim_evidence enable row level security;

create policy "claim_evidence: customer read own"
  on public.claim_evidence for select
  using (exists (select 1 from public.claims c where c.id = claim_id and c.customer_id = (select auth.uid())));

create policy "claim_evidence: staff read all"
  on public.claim_evidence for select
  using (public.is_staff());

create policy "claim_evidence: customer insert on own open claim"
  on public.claim_evidence for insert
  with check (
    exists (
      select 1 from public.claims c
      where c.id = claim_id
        and c.customer_id = (select auth.uid())
        and c.status not in ('RESOLVED', 'REJECTED', 'CLOSED')
    )
  );

create policy "claim_evidence: staff insert"
  on public.claim_evidence for insert
  with check (public.is_staff());

create table public.claim_events (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete cascade,
  actor_id uuid references public.profiles (id),
  action text not null,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.claim_events enable row level security;

create policy "claim_events: customer read own"
  on public.claim_events for select
  using (exists (select 1 from public.claims c where c.id = claim_id and c.customer_id = (select auth.uid())));

create policy "claim_events: staff read all"
  on public.claim_events for select
  using (public.is_staff());

create policy "claim_events: staff insert"
  on public.claim_events for insert
  with check (public.is_staff());

create or replace function public.log_claim_status_change()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.claim_events (claim_id, actor_id, action, notes)
    values (new.id, new.customer_id, 'CLAIM_OPENED', new.description);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.claim_events (claim_id, actor_id, action, notes)
    values (new.id, auth.uid(), 'STATUS_CHANGED', format('%s -> %s', old.status, new.status));

    if new.status in ('RESOLVED', 'REJECTED', 'CLOSED') and new.resolved_at is null then
      new.resolved_at := now();
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger claims_log_lifecycle
  before insert or update on public.claims
  for each row execute procedure public.log_claim_status_change();

insert into storage.buckets (id, name, public)
values ('claim-evidence', 'claim-evidence', true)
on conflict (id) do nothing;

create policy "claim-evidence: public read"
  on storage.objects for select
  using (bucket_id = 'claim-evidence');

create policy "claim-evidence: authenticated upload"
  on storage.objects for insert
  with check (bucket_id = 'claim-evidence' and (select auth.uid()) is not null);
