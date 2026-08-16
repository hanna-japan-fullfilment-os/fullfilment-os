-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 69: Limited-Release Command
-- Center
--
-- Section 50: "Japan has many products sold through preorders,
-- lotteries and limited launch windows. The system should support:
-- launch calendar, release countdown, lottery-entry management,
-- customer spending authorization, quantity limits, identity or
-- account restrictions, backup product choices, purchase-success
-- notifications, automatic refund when unsuccessful."
--
-- "Automatic refund when unsuccessful" is the load-bearing
-- requirement that shapes the whole design: it implies customers pay
-- upfront to enter, not just authorize a hold — this build has no
-- payment-intent-with-manual-capture mechanism, only real Stripe
-- Checkout sessions (a full charge) everywhere else. Losing entries
-- get a real REFUND_TO_WALLET credit, reusing Module 45's exact
-- group-buy-cancellation refund pattern (same loop shape, same
-- wallet_transactions insert), not a new payment/refund mechanism.
--
-- "Identity or account restrictions" is honestly built as one entry
-- per customer per release (a real unique constraint), not KYC/
-- ID-document verification — matching the same honest-scope precedent
-- Module 67 already set for identity verification. "Backup product
-- choices" is a simple text field, not a full alternate-inventory-
-- matching engine.
-- =====================================================================

create type public.limited_release_status as enum ('UPCOMING', 'ENTRY_OPEN', 'DRAWING', 'COMPLETED', 'CANCELLED');
create type public.limited_release_entry_status as enum ('PENDING_PAYMENT', 'ENTERED', 'WON', 'LOST', 'REFUNDED');

create table public.limited_releases (
  id uuid primary key default gen_random_uuid(),
  product_name text not null,
  description text,
  launch_at timestamptz not null,
  entry_deadline timestamptz not null,
  quantity_available integer not null,
  price_jpy numeric(10, 2) not null,
  status public.limited_release_status not null default 'UPCOMING',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.limited_releases enable row level security;

create policy "limited_releases: public read"
  on public.limited_releases for select
  using ((select auth.uid()) is not null);

create policy "limited_releases: staff write"
  on public.limited_releases for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.limited_release_entries (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.limited_releases (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  backup_choice_notes text,
  payment_id text,
  amount_paid_jpy numeric(10, 2),
  status public.limited_release_entry_status not null default 'PENDING_PAYMENT',
  entered_at timestamptz not null default now(),
  unique (release_id, customer_id)
);

alter table public.limited_release_entries enable row level security;

create policy "limited_release_entries: customer reads own"
  on public.limited_release_entries for select
  using ((select auth.uid()) = customer_id);

create policy "limited_release_entries: customer creates own pending entry"
  on public.limited_release_entries for insert
  with check ((select auth.uid()) = customer_id and status = 'PENDING_PAYMENT');

create policy "limited_release_entries: staff full access"
  on public.limited_release_entries for all
  using (public.is_staff())
  with check (public.is_staff());

-- Called exclusively by the Stripe webhook's service-role client
-- after real payment confirmation — same security model as Module
-- 63/68's completion functions. amount_paid_jpy is already set at
-- entry creation (matching the established pattern of
-- marketplace_purchases.price_paid_brl), not passed here — the
-- webhook has no established precedent for extracting a charged
-- amount from the Stripe session itself, so this doesn't introduce
-- an unverified one. Idempotency guard (only proceeds if still
-- PENDING_PAYMENT) matters for the same reason it did in Module
-- 63/68.
create function public.confirm_limited_release_entry(p_entry_id uuid, p_payment_id text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_status public.limited_release_entry_status;
begin
  select status into v_status from public.limited_release_entries where id = p_entry_id;

  if v_status is distinct from 'PENDING_PAYMENT' then
    return;
  end if;

  update public.limited_release_entries
  set status = 'ENTERED', payment_id = p_payment_id
  where id = p_entry_id;
end;
$$;

-- Staff-only, enforced inside the function. Real fairness: if entries
-- don't exceed quantity_available, everyone wins outright — no need
-- for random selection to pick losers that don't exist. Otherwise,
-- Postgres's own random() ordering selects real winners; every other
-- ENTERED entry becomes LOST and immediately gets a real
-- REFUND_TO_WALLET credit, reusing Module 45's exact loop-and-refund
-- shape rather than inventing a new refund mechanism.
create function public.run_limited_release_drawing(p_release_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_quantity integer;
  v_entry_count integer;
  v_entry record;
begin
  if not public.is_staff() then
    raise exception 'Only staff can run a limited-release drawing';
  end if;

  select quantity_available into v_quantity from public.limited_releases where id = p_release_id and status = 'ENTRY_OPEN';
  if v_quantity is null then
    raise exception 'Release not found or not open for entries';
  end if;

  select count(*) into v_entry_count from public.limited_release_entries where release_id = p_release_id and status = 'ENTERED';

  update public.limited_releases set status = 'DRAWING' where id = p_release_id;

  if v_entry_count <= v_quantity then
    update public.limited_release_entries set status = 'WON' where release_id = p_release_id and status = 'ENTERED';
  else
    update public.limited_release_entries
    set status = 'WON'
    where id in (
      select id from public.limited_release_entries
      where release_id = p_release_id and status = 'ENTERED'
      order by random()
      limit v_quantity
    );

    for v_entry in
      select * from public.limited_release_entries where release_id = p_release_id and status = 'ENTERED'
    loop
      insert into public.wallet_transactions (customer_id, transaction_type, amount_brl, reference_type, reference_id, notes, created_by)
      values (v_entry.customer_id, 'REFUND_TO_WALLET', v_entry.amount_paid_jpy * 0.034, 'LIMITED_RELEASE', v_entry.id,
              'Limited-release drawing was not successful — refunded to Hanna Wallet', auth.uid());

      update public.limited_release_entries set status = 'LOST' where id = v_entry.id;
    end loop;
  end if;

  update public.limited_releases set status = 'COMPLETED' where id = p_release_id;
end;
$$;
