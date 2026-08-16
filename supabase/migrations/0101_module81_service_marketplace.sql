-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 81: Service Marketplace
--
-- Section 62: "Eventually, let customers add specialized services:
-- authentication, electronics testing, clothing measurements, sneaker
-- condition inspection, watch inspection, beauty ingredient analysis,
-- collectible grading preparation, Japanese warranty registration,
-- engraving, gift wrapping, repair, cleaning, professional
-- photography. Hanna coordinates the service and tracks the product
-- before returning it to the warehouse."
--
-- The document's own "Eventually" framing (the same forward-looking
-- scope Module 66 used for white-label concierge) means a full,
-- specialized workflow for all thirteen services would be
-- over-building. One unified table, not thirteen — the document's
-- own core sentence ("Hanna coordinates the service and tracks the
-- product") is the same real lifecycle for all thirteen: a package
-- leaves the warehouse for a provider, the service happens, the
-- package returns. That lifecycle is what's built for real here, with
-- real payment (reusing createPaymentCheckoutSession, the same
-- function every other real payment flow in this build uses) and a
-- real, distinct package status for the "temporarily gone, expected
-- back" state — not thirteen specialized service checklists, which
-- would each be its own genuinely large feature.
-- =====================================================================

create type public.marketplace_service_type as enum (
  'AUTHENTICATION', 'ELECTRONICS_TESTING', 'CLOTHING_MEASUREMENTS', 'SNEAKER_CONDITION_INSPECTION',
  'WATCH_INSPECTION', 'BEAUTY_INGREDIENT_ANALYSIS', 'COLLECTIBLE_GRADING_PREPARATION',
  'JAPANESE_WARRANTY_REGISTRATION', 'ENGRAVING', 'GIFT_WRAPPING', 'REPAIR', 'CLEANING', 'PROFESSIONAL_PHOTOGRAPHY'
);
create type public.service_request_status as enum (
  'REQUESTED', 'CONFIRMED', 'PENDING_PAYMENT', 'OUT_FOR_SERVICE', 'COMPLETED', 'RETURNED_TO_WAREHOUSE', 'CANCELLED'
);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  service_type public.marketplace_service_type not null,
  provider_name text,
  price_jpy numeric(10, 2),
  payment_id text,
  status public.service_request_status not null default 'REQUESTED',
  customer_notes text,
  staff_notes text,
  requested_at timestamptz not null default now(),
  sent_out_at timestamptz,
  completed_at timestamptz,
  returned_at timestamptz
);

alter table public.service_requests enable row level security;

create policy "service_requests: customer full access to own"
  on public.service_requests for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "service_requests: staff full access"
  on public.service_requests for all
  using (public.is_staff())
  with check (public.is_staff());

-- Staff-only, enforced inside the function — confirming a real
-- provider and a real price is a judgment call a human made.
create function public.confirm_service_request(
  p_request_id uuid,
  p_provider_name text,
  p_price_jpy numeric
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'Only staff can confirm a service request';
  end if;

  update public.service_requests
  set status = 'PENDING_PAYMENT', provider_name = p_provider_name, price_jpy = p_price_jpy
  where id = p_request_id and status = 'REQUESTED';
end;
$$;

-- Called exclusively by the Stripe webhook's service-role client
-- after real payment confirmation — same security model as Modules
-- 63/68/69's completion functions. Moves the package to
-- OUT_FOR_SERVICE, the real, distinct status this module exists to
-- add.
create function public.confirm_service_payment(p_request_id uuid, p_payment_id text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_status public.service_request_status;
  v_package_id uuid;
begin
  select status, package_id into v_status, v_package_id from public.service_requests where id = p_request_id;

  if v_status is distinct from 'PENDING_PAYMENT' then
    return;
  end if;

  update public.service_requests
  set status = 'OUT_FOR_SERVICE', payment_id = p_payment_id, sent_out_at = now()
  where id = p_request_id;

  update public.packages set status = 'OUT_FOR_SERVICE' where id = v_package_id;
end;
$$;

-- Staff-only, enforced inside the function — the real "Hanna
-- coordinates the service and tracks the product before returning it
-- to the warehouse" moment: the package genuinely comes back.
create function public.return_service_request_to_warehouse(p_request_id uuid, p_return_package_status public.package_status)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_package_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Only staff can mark a service request returned to the warehouse';
  end if;

  select package_id into v_package_id from public.service_requests where id = p_request_id and status = 'COMPLETED';
  if v_package_id is null then
    raise exception 'Service request not found or not completed yet';
  end if;

  update public.service_requests set status = 'RETURNED_TO_WAREHOUSE', returned_at = now() where id = p_request_id;
  update public.packages set status = p_return_package_status where id = v_package_id;
end;
$$;
