-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 21 (continued): quotation
-- workflow state transitions.
--
-- Same security posture as shipment payment (Module 19): a quotation
-- is only ever marked approved/paid from the verified Stripe webhook,
-- never directly from the customer's browser. mark_quotation_approved
-- is designed to be called with the service-role client from that
-- webhook — it still enforces the business rule (must be QUOTED, not
-- expired) centrally rather than trusting the caller, same as every
-- other state-transition function in this codebase.
-- =====================================================================

create function public.create_quotation(
  p_request_id uuid,
  p_product_price_jpy integer,
  p_domestic_shipping_jpy integer,
  p_service_fee_jpy integer,
  p_estimated_intl_shipping_jpy integer,
  p_estimated_import_tax_brl numeric,
  p_exchange_rate_used numeric,
  p_estimated_total_brl numeric,
  p_expected_purchase_date date,
  p_expected_delivery_date date
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_is_staff boolean;
  v_status public.shopping_request_status;
  v_quotation_id uuid;
begin
  select exists(
    select 1 from public.profiles where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;

  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  select status into v_status from public.personal_shopping_requests where id = p_request_id;

  if v_status is null then
    raise exception 'Request not found';
  end if;
  if v_status not in ('REQUESTED', 'QUOTED') then
    raise exception 'Can only quote a request that is REQUESTED or being re-quoted — this one is %', v_status;
  end if;

  insert into public.quotations (
    request_id, product_price_jpy, domestic_shipping_jpy, service_fee_jpy,
    estimated_intl_shipping_jpy, estimated_import_tax_brl, exchange_rate_used,
    estimated_total_brl, expected_purchase_date, expected_delivery_date, created_by
  )
  values (
    p_request_id, p_product_price_jpy, p_domestic_shipping_jpy, p_service_fee_jpy,
    p_estimated_intl_shipping_jpy, p_estimated_import_tax_brl, p_exchange_rate_used,
    p_estimated_total_brl, p_expected_purchase_date, p_expected_delivery_date, auth.uid()
  )
  returning id into v_quotation_id;

  update public.personal_shopping_requests
  set status = 'QUOTED', updated_at = now()
  where id = p_request_id;

  return v_quotation_id;
end;
$$;

-- Called ONLY from the verified Stripe webhook (service-role client) —
-- never exposed to a customer's own request. See createPaymentCheckoutSession
-- in src/lib/payments.ts and the webhook handler for the full flow.
create function public.mark_quotation_approved(
  p_quotation_id uuid,
  p_payment_reference text
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_request_id uuid;
  v_request_status public.shopping_request_status;
  v_expires_at timestamptz;
begin
  select request_id, expires_at into v_request_id, v_expires_at
  from public.quotations where id = p_quotation_id;

  if v_request_id is null then
    raise exception 'Quotation not found';
  end if;

  if v_expires_at < now() then
    raise exception 'This quotation has expired — generate a new one before payment can be accepted';
  end if;

  select status into v_request_status from public.personal_shopping_requests where id = v_request_id;

  if v_request_status <> 'QUOTED' then
    raise exception 'Request is not awaiting quotation approval — it is %', v_request_status;
  end if;

  update public.quotations
  set approved_at = now(), payment_reference = p_payment_reference
  where id = p_quotation_id;

  update public.personal_shopping_requests
  set status = 'APPROVED', updated_at = now()
  where id = v_request_id;
end;
$$;

create function public.mark_request_purchasing(p_request_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_is_staff boolean;
  v_status public.shopping_request_status;
begin
  select exists(
    select 1 from public.profiles where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;

  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  select status into v_status from public.personal_shopping_requests where id = p_request_id;

  if v_status <> 'APPROVED' then
    raise exception 'Request must be APPROVED before purchasing can start — it is %', v_status;
  end if;

  update public.personal_shopping_requests
  set status = 'PURCHASING', updated_at = now()
  where id = p_request_id;
end;
$$;

-- The bridge back into the existing package lifecycle (Module 3
-- onward) — this is where a personal-shopping request stops being its
-- own thing and becomes a real, trackable package.
create function public.mark_request_purchased(
  p_request_id uuid,
  p_tracking_number text,
  p_merchant text,
  p_declared_value_jpy integer
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_is_staff boolean;
  v_status public.shopping_request_status;
  v_customer_id uuid;
  v_description text;
  v_package_id uuid;
begin
  select exists(
    select 1 from public.profiles where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;

  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  select status, customer_id, description into v_status, v_customer_id, v_description
  from public.personal_shopping_requests where id = p_request_id;

  if v_status <> 'PURCHASING' then
    raise exception 'Request must be PURCHASING before it can be marked purchased — it is %', v_status;
  end if;

  insert into public.packages (
    customer_id, tracking_number, merchant, description, status, source,
    personal_shopping_request_id, declared_value_jpy
  )
  values (
    v_customer_id, p_tracking_number, p_merchant, v_description, 'EXPECTED', 'PERSONAL_SHOPPING',
    p_request_id, p_declared_value_jpy
  )
  returning id into v_package_id;

  update public.personal_shopping_requests
  set status = 'PURCHASED', updated_at = now()
  where id = p_request_id;

  return v_package_id;
end;
$$;
