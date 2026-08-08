-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 11: Customer Shipping Choice & Checkout
--
-- Same pattern as consolidation_jobs (Module 6): no direct write
-- policies for anyone, all writes go through SECURITY DEFINER functions
-- that re-validate everything server-side. This matters more here than
-- anywhere else so far — the price on a shipment must come from
-- Module 10's rate table at creation time, never from client input,
-- or a tampered request could set its own price.
-- =====================================================================

create type public.shipment_status as enum (
  'PENDING_PAYMENT',
  'PAID',
  'LABEL_CREATED',
  'SHIPPED',
  'DELIVERED'
);

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  consolidation_job_id uuid not null unique references public.consolidation_jobs (id),
  carrier public.shipping_carrier not null,
  service_level text not null,
  price_jpy integer not null,
  status public.shipment_status not null default 'PENDING_PAYMENT',
  payment_id text,
  declared_value_jpy integer not null default 0,
  weight_g integer not null,
  box_id uuid references public.boxes (id),
  created_at timestamptz not null default now()
);

alter table public.shipments enable row level security;

create policy "shipments: read own"
  on public.shipments for select
  using (auth.uid() = customer_id);

create policy "shipments: staff read all"
  on public.shipments for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- ---------------------------------------------------------------------
-- create_shipment_draft: the only way a shipment gets created. Re-checks
-- everything a tampered client request might try to skip:
--   - the job belongs to the caller
--   - the job is actually PACKED (real weight exists, not an estimate)
--   - no shipment already exists for this job (one shipment per job)
--   - the price comes from shipping_rates at THIS moment, keyed on the
--     job's real weight and the customer's destination — never trusts
--     a price passed in from outside
-- ---------------------------------------------------------------------
create function public.create_shipment_draft(
  p_job_id uuid,
  p_carrier public.shipping_carrier
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid := auth.uid();
  v_job public.consolidation_jobs%rowtype;
  v_country text;
  v_weight_g integer;
  v_price_jpy integer;
  v_declared_value integer;
  v_service_level text;
  v_shipment_id uuid;
begin
  if v_customer_id is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_job from public.consolidation_jobs where id = p_job_id;

  if v_job.id is null then
    raise exception 'Job not found';
  end if;

  if v_job.customer_id <> v_customer_id then
    raise exception 'Not authorized for this job';
  end if;

  if v_job.status <> 'PACKED' then
    raise exception 'This job is not ready for shipping yet — it must be packed first';
  end if;

  if exists (select 1 from public.shipments where consolidation_job_id = p_job_id) then
    raise exception 'A shipment already exists for this job';
  end if;

  select country into v_country from public.profiles where id = v_customer_id;
  if v_country is null or v_country = '' then
    raise exception 'No destination country on file for this account';
  end if;

  v_weight_g := round(v_job.actual_weight_kg * 1000);

  select price_jpy into v_price_jpy
  from public.shipping_rates
  where carrier = p_carrier
    and destination_country ilike v_country
    and weight_min_g <= v_weight_g
    and weight_max_g >= v_weight_g
  order by price_jpy asc
  limit 1;

  if v_price_jpy is null then
    raise exception 'No shipping rate available for % to % at % g', p_carrier, v_country, v_weight_g;
  end if;

  -- Sum the declared value of every package in the job from its matched
  -- product's default (Module 8) — packages with no matched product
  -- contribute 0. This is a starting estimate for the customs
  -- declaration Module 12 builds properly; it is not a substitute for
  -- verified customs data.
  select coalesce(sum(pr.declared_value_jpy_default), 0) into v_declared_value
  from public.consolidation_job_packages cjp
  join public.packages pkg on pkg.id = cjp.package_id
  left join public.products pr on pr.id = pkg.product_id
  where cjp.job_id = p_job_id;

  v_service_level := case p_carrier
    when 'JAPAN_POST_EMS' then 'EMS'
    when 'JAPAN_POST_SURFACE' then 'Surface'
    when 'DHL' then 'Standard'
    when 'FEDEX' then 'Standard'
  end;

  insert into public.shipments (
    customer_id, consolidation_job_id, carrier, service_level,
    price_jpy, declared_value_jpy, weight_g, box_id
  )
  values (
    v_customer_id, p_job_id, p_carrier, v_service_level,
    v_price_jpy, v_declared_value, v_weight_g, v_job.box_id
  )
  returning id into v_shipment_id;

  return v_shipment_id;
end;
$$;

-- ---------------------------------------------------------------------
-- mark_shipment_paid: transitions PENDING_PAYMENT -> PAID and records
-- the payment reference. In a real deployment this should only ever be
-- called from a verified payment-provider webhook, not directly by the
-- customer's browser — see src/lib/payments.ts for how this codebase
-- currently stubs that (no real provider wired up yet, so this is
-- called directly after a mocked "payment" for now, clearly labeled as
-- such in the UI). Re-validates ownership and status regardless.
-- ---------------------------------------------------------------------
create function public.mark_shipment_paid(
  p_shipment_id uuid,
  p_payment_reference text
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid := auth.uid();
  v_shipment public.shipments%rowtype;
begin
  select * into v_shipment from public.shipments where id = p_shipment_id;

  if v_shipment.id is null then
    raise exception 'Shipment not found';
  end if;

  if v_shipment.customer_id <> v_customer_id then
    raise exception 'Not authorized for this shipment';
  end if;

  if v_shipment.status <> 'PENDING_PAYMENT' then
    raise exception 'This shipment is not awaiting payment — it is %', v_shipment.status;
  end if;

  update public.shipments
  set status = 'PAID', payment_id = p_payment_reference
  where id = p_shipment_id;
end;
$$;
