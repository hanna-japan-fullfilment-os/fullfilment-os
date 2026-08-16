-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 43: Hanna Wallet
--
-- Section 24. The source document's own guardrail: "Financial
-- functionality requires careful payment, accounting, consumer-
-- protection and compliance design. The first version can use
-- payment-provider balances or internal credits rather than acting
-- like a bank." Built exactly that way — this is a store-credit
-- ledger (deposits already collected via the existing Stripe flows,
-- cashback, promotional credits, refunds-to-wallet), never a held-
-- funds account Hanna custodies like a bank would.
--
-- No stored balance column anywhere — balance is always computed by
-- summing wallet_transactions. This isn't a stylistic choice: Module
-- 30's real bug (a customer could self-write their own
-- loyalty_points_balance via the "customers can update their own
-- profile" policy, since that policy predated the balance column and
-- had no reason to exclude it) only existed because a balance was
-- stored and therefore writable. With no balance column at all, that
-- entire bug category cannot recur here by construction, not by a
-- guard trigger bolted on after the fact.
-- =====================================================================

create type public.wallet_transaction_type as enum (
  'DEPOSIT', 'CASHBACK', 'PROMOTIONAL_CREDIT', 'REFERRAL_REWARD', 'REFUND_TO_WALLET',
  'SPEND', 'ADJUSTMENT'
);

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  transaction_type public.wallet_transaction_type not null,
  -- Positive = adds to balance, negative = spends from it.
  amount_brl numeric(10, 2) not null,
  reference_type public.ledger_reference_type,
  reference_id uuid,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.wallet_transactions enable row level security;

create policy "wallet_transactions: customer read own"
  on public.wallet_transactions for select
  using ((select auth.uid()) = customer_id);

create policy "wallet_transactions: staff read all"
  on public.wallet_transactions for select
  using (public.is_staff());

-- Deposits/cashback/promo credits/referral rewards/refunds-to-wallet
-- are all staff-initiated internal credits, matching "internal
-- credits, not a bank" — a customer cannot credit their own wallet
-- directly (that would be the same self-escalation shape Module 30
-- had to fix, this time avoided from the start).
create policy "wallet_transactions: staff insert"
  on public.wallet_transactions for insert
  with check (public.is_staff());

-- Reserving funds for an auction bid (Section 24, ties to Module 31's
-- BID_FOR_ME mode) — a separate, updatable "hold" concept, distinct
-- from the immutable transaction history above. A reservation doesn't
-- move money; it just marks part of the balance unavailable until
-- released or consumed.
create type public.wallet_reservation_status as enum ('ACTIVE', 'RELEASED', 'CONSUMED');

create table public.wallet_reservations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  amount_brl numeric(10, 2) not null,
  reference_type public.ledger_reference_type,
  reference_id uuid,
  status public.wallet_reservation_status not null default 'ACTIVE',
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

alter table public.wallet_reservations enable row level security;

create policy "wallet_reservations: customer read own"
  on public.wallet_reservations for select
  using ((select auth.uid()) = customer_id);

create policy "wallet_reservations: staff all"
  on public.wallet_reservations for select
  using (public.is_staff());

create policy "wallet_reservations: staff write"
  on public.wallet_reservations for all
  using (public.is_staff())
  with check (public.is_staff());

-- Auto-approval limit and family-account balance are the two "for
-- trusted customers, you could eventually offer" capabilities the
-- source document itself frames as aspirational. Only the limit VALUE
-- is stored here — displayed, staff-configurable, but deliberately
-- NOT wired into any purchase flow to actually skip human review.
-- Auto-executing a real purchase without confirmation is a business/
-- compliance decision with real financial risk beyond what this build
-- should silently automate — same "eventually" framing this document
-- uses for the 3D box visualization (Module 37) and the Smart-Box
-- feature itself.
alter table public.profiles
  add column wallet_auto_approval_limit_jpy integer;

-- Same guard-trigger pattern as Module 30's membership_tier/
-- loyalty_points_balance protection, applied here because this field
-- genuinely is a plain column on profiles (unlike the wallet balance
-- itself, which was designed to not need this protection at all).
create or replace function public.guard_wallet_auto_approval_limit()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.wallet_auto_approval_limit_jpy is distinct from old.wallet_auto_approval_limit_jpy
     and not public.is_staff()
     and pg_trigger_depth() <= 1 then
    raise exception 'wallet_auto_approval_limit_jpy can only be changed by staff';
  end if;

  return new;
end;
$$;

create trigger guard_wallet_auto_approval_limit_trigger
  before update on public.profiles
  for each row execute procedure public.guard_wallet_auto_approval_limit();
