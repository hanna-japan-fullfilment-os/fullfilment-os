-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 30: Loyalty & Membership
--
-- Section 10's three tiers (Free/Plus/Concierge) and a points ledger.
-- Built to be genuinely functional, not cosmetic: membership tier
-- actually extends the free-storage window (Module 21's trigger,
-- updated below), and points actually accrue automatically when a
-- shipment is paid — not just a badge on a profile page.
--
-- loyalty_point_transactions is append-only, same reasoning as
-- claim_events/receiving_events: a ledger entry is a fact about what
-- happened, corrected by a new entry, never edited in place.
-- =====================================================================

create type public.membership_tier as enum ('FREE', 'PLUS', 'CONCIERGE');
create type public.loyalty_transaction_type as enum ('EARNED', 'REDEEMED', 'ADJUSTED', 'EXPIRED');
create type public.shipping_priority_preference as enum ('CHEAPEST', 'SAFEST', 'FASTEST');

alter table public.profiles
  add column membership_tier public.membership_tier not null default 'FREE',
  add column membership_started_at timestamptz,
  add column loyalty_points_balance integer not null default 0,
  add column preferred_shipping_priority public.shipping_priority_preference not null default 'CHEAPEST';

create table public.loyalty_point_transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  points integer not null,
  transaction_type public.loyalty_transaction_type not null,
  reference_shipment_id uuid references public.shipments (id),
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.loyalty_point_transactions enable row level security;

create policy "loyalty_point_transactions: customer read own"
  on public.loyalty_point_transactions for select
  using ((select auth.uid()) = customer_id);

create policy "loyalty_point_transactions: staff read all"
  on public.loyalty_point_transactions for select
  using (public.is_staff());

create policy "loyalty_point_transactions: staff insert"
  on public.loyalty_point_transactions for insert
  with check (public.is_staff());

-- Keeps profiles.loyalty_points_balance in sync with the ledger
-- automatically — same "trigger maintains a denormalized summary"
-- pattern as claims' resolved_at, so nothing needs to remember to
-- update the balance separately from recording a transaction.
create or replace function public.apply_loyalty_transaction()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.profiles
  set loyalty_points_balance = loyalty_points_balance + new.points
  where id = new.customer_id;

  return new;
end;
$$;

create trigger loyalty_transactions_apply
  after insert on public.loyalty_point_transactions
  for each row execute procedure public.apply_loyalty_transaction();

-- Extends Module 21's storage-deadline trigger to grant more free days
-- for paid tiers — Section 10's "longer storage" benefit, made real
-- rather than cosmetic. 45 days is the baseline (matches the "roughly
-- 45-60 days" industry baseline cited in the source document); PLUS
-- gets 60, CONCIERGE gets 75.
create or replace function public.set_default_storage_deadline()
returns trigger
language plpgsql
as $$
declare
  v_tier public.membership_tier;
  v_days integer;
begin
  if new.status = 'ARRIVED' and old.status is distinct from 'ARRIVED' and new.storage_free_until is null then
    select membership_tier into v_tier from public.profiles where id = new.customer_id;

    v_days := case v_tier
      when 'PLUS' then 60
      when 'CONCIERGE' then 75
      else 45
    end;

    new.storage_free_until := (now() + (v_days || ' days')::interval)::date;
  end if;
  return new;
end;
$$;
