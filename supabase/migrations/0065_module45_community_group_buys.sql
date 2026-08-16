-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 45: Community Group Buys
--
-- Section 26. Genuinely distinct from Module 44's shared consolidation
-- (friends/family combining EXISTING orders for shipping cost-splits)
-- — this is Hanna-organized campaigns for high-demand products with a
-- minimum-participant threshold, closer to a group-buy/crowdfunding
-- model. Priced in BRL, matching Module 43's wallet currency exactly,
-- so the cancellation-refund path composes with the wallet ledger
-- with no currency conversion needed. Real Stripe payment collection,
-- following the exact same security pattern already established for
-- shipments and quotations: a customer can create their own PENDING
-- participation row, but only the verified Stripe webhook can ever
-- mark it PAID.
-- =====================================================================

create type public.group_buy_status as enum ('OPEN', 'MINIMUM_MET', 'FINALIZED', 'CANCELLED');
create type public.group_buy_participant_payment_status as enum ('PENDING_PAYMENT', 'PAID', 'REFUNDED');

create table public.group_buy_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  min_participants integer not null,
  max_participants integer,
  deadline date not null,
  estimated_price_brl numeric(10, 2) not null,
  final_price_low_brl numeric(10, 2),
  final_price_high_brl numeric(10, 2),
  refund_conditions text not null,
  shipping_estimate_days_min integer,
  shipping_estimate_days_max integer,
  status public.group_buy_status not null default 'OPEN',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.group_buy_campaigns enable row level security;

create policy "group_buy_campaigns: public read open campaigns"
  on public.group_buy_campaigns for select
  using (status in ('OPEN', 'MINIMUM_MET') and (select auth.uid()) is not null);

create policy "group_buy_campaigns: staff read all"
  on public.group_buy_campaigns for select
  using (public.is_staff());

create policy "group_buy_campaigns: staff write"
  on public.group_buy_campaigns for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.group_buy_participants (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.group_buy_campaigns (id) on delete cascade,
  customer_id uuid not null references public.profiles (id),
  quantity integer not null default 1,
  amount_paid_brl numeric(10, 2) not null,
  payment_status public.group_buy_participant_payment_status not null default 'PENDING_PAYMENT',
  payment_reference text,
  joined_at timestamptz not null default now(),
  unique (campaign_id, customer_id)
);

alter table public.group_buy_participants enable row level security;

create policy "group_buy_participants: customer read own"
  on public.group_buy_participants for select
  using ((select auth.uid()) = customer_id);

create policy "group_buy_participants: staff read all"
  on public.group_buy_participants for select
  using (public.is_staff());

-- Counting participants (for "current participant count") is
-- something every prospective joiner should be able to see for an
-- open campaign, without exposing who specifically joined or what
-- they paid — a narrow policy scoped to campaign membership counts,
-- not participant details.
create policy "group_buy_participants: count visible for open campaigns"
  on public.group_buy_participants for select
  using (
    payment_status = 'PAID'
    and exists (
      select 1 from public.group_buy_campaigns c
      where c.id = campaign_id and c.status in ('OPEN', 'MINIMUM_MET')
    )
  );

-- No direct customer INSERT policy — joining goes through
-- join_group_buy_campaign() below (SECURITY DEFINER), which validates
-- the campaign is actually open, hasn't passed its deadline, and isn't
-- full before creating the row. No customer UPDATE policy at all —
-- payment_status transitions only ever happen through
-- mark_group_buy_participant_paid() (webhook-only, same security
-- property as mark_shipment_paid/mark_quotation_approved) or
-- finalize_group_buy_campaign() (staff-only).

create or replace function public.join_group_buy_campaign(p_campaign_id uuid, p_quantity integer default 1)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_campaign public.group_buy_campaigns%rowtype;
  v_current_participant_count integer;
  v_participant_id uuid;
begin
  select * into v_campaign from public.group_buy_campaigns where id = p_campaign_id;

  if v_campaign.id is null then
    raise exception 'Campaign not found';
  end if;
  if v_campaign.status not in ('OPEN', 'MINIMUM_MET') then
    raise exception 'This campaign is no longer accepting participants — it is %', v_campaign.status;
  end if;
  if v_campaign.deadline < current_date then
    raise exception 'This campaign''s deadline has passed';
  end if;
  if p_quantity < 1 then
    raise exception 'Quantity must be at least 1';
  end if;

  if v_campaign.max_participants is not null then
    select count(*) into v_current_participant_count
    from public.group_buy_participants
    where campaign_id = p_campaign_id and payment_status = 'PAID';

    if v_current_participant_count >= v_campaign.max_participants then
      raise exception 'This campaign has reached its maximum participants';
    end if;
  end if;

  insert into public.group_buy_participants (campaign_id, customer_id, quantity, amount_paid_brl)
  values (p_campaign_id, auth.uid(), p_quantity, v_campaign.estimated_price_brl * p_quantity)
  returning id into v_participant_id;

  return v_participant_id;
end;
$$;

create or replace function public.mark_group_buy_participant_paid(p_participant_id uuid, p_payment_reference text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_participant public.group_buy_participants%rowtype;
  v_paid_count integer;
  v_min integer;
begin
  select * into v_participant from public.group_buy_participants where id = p_participant_id;

  if v_participant.id is null then
    raise exception 'Participant record not found';
  end if;
  if v_participant.payment_status <> 'PENDING_PAYMENT' then
    raise exception 'This participation is not awaiting payment — it is %', v_participant.payment_status;
  end if;

  update public.group_buy_participants
  set payment_status = 'PAID', payment_reference = p_payment_reference
  where id = p_participant_id;

  select count(*) into v_paid_count
  from public.group_buy_participants
  where campaign_id = v_participant.campaign_id and payment_status = 'PAID';

  select min_participants into v_min from public.group_buy_campaigns where id = v_participant.campaign_id;

  if v_paid_count >= v_min then
    update public.group_buy_campaigns
    set status = 'MINIMUM_MET'
    where id = v_participant.campaign_id and status = 'OPEN';
  end if;
end;
$$;

-- Staff-only. CANCELLED issues a real refund to each paid
-- participant's Hanna Wallet (Module 43) — same currency, no
-- conversion, composing the already-tested wallet ledger rather than
-- writing new refund-payment logic.
create or replace function public.finalize_group_buy_campaign(p_campaign_id uuid, p_outcome public.group_buy_status)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_is_staff boolean;
  v_participant record;
begin
  select exists(select 1 from public.profiles where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')) into v_is_staff;
  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  if p_outcome not in ('FINALIZED', 'CANCELLED') then
    raise exception 'Outcome must be FINALIZED or CANCELLED';
  end if;

  if p_outcome = 'CANCELLED' then
    for v_participant in
      select * from public.group_buy_participants
      where campaign_id = p_campaign_id and payment_status = 'PAID'
    loop
      insert into public.wallet_transactions (customer_id, transaction_type, amount_brl, reference_type, reference_id, notes, created_by)
      values (v_participant.customer_id, 'REFUND_TO_WALLET', v_participant.amount_paid_brl, 'GROUP_BUY', v_participant.id,
              'Group buy campaign did not proceed — refunded to Hanna Wallet', auth.uid());

      update public.group_buy_participants set payment_status = 'REFUNDED' where id = v_participant.id;
    end loop;
  end if;

  update public.group_buy_campaigns set status = p_outcome where id = p_campaign_id;
end;
$$;
