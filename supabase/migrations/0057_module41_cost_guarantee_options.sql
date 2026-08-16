-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 41: Cost Guarantee Options
--
-- Section 22's two quotation types. "Estimated" already existed in
-- spirit (Module 21's quotations), but never stored an actual low/high
-- range the way the source document's own example shows ("Final cost
-- may vary between R$830 and R$920") — quotations only ever stored a
-- single point total. "Protected" is genuinely new: the customer pays
-- a premium and Hanna commits to specific components not changing.
--
-- Honesty boundary the source document draws itself: "you may not be
-- able to guarantee customs charges, exchange rates or carrier
-- remeasurement, but you can guarantee your own fees." This build
-- follows that exactly — guaranteed_component_labels and
-- variable_component_labels are plain-language lists surfaced to the
-- customer, not an automated billing-reconciliation engine. Honoring
-- a guarantee (absorbing a cost overrun on a guaranteed component) is
-- a staff commitment this build records and displays, not something
-- automatically enforced against a later invoice — that would require
-- a full post-purchase cost-reconciliation system this pass doesn't
-- build, and pretending otherwise would overstate what's here.
-- =====================================================================

create type public.quotation_type as enum ('ESTIMATED', 'PROTECTED');

alter table public.quotations
  add column quotation_type public.quotation_type not null default 'ESTIMATED',
  add column protection_premium_jpy integer,
  add column guaranteed_component_labels text[],
  add column variable_component_labels text[],
  add column estimated_total_brl_low numeric(10, 2),
  add column estimated_total_brl_high numeric(10, 2);

create or replace function public.create_quotation(
  p_request_id uuid,
  p_product_price_jpy integer,
  p_domestic_shipping_jpy integer,
  p_service_fee_jpy integer,
  p_estimated_intl_shipping_jpy integer,
  p_estimated_import_tax_brl numeric,
  p_exchange_rate_used numeric,
  p_estimated_total_brl numeric,
  p_expected_purchase_date date,
  p_expected_delivery_date date,
  p_quotation_type public.quotation_type default 'ESTIMATED',
  p_protection_premium_jpy integer default null,
  p_guaranteed_component_labels text[] default null,
  p_variable_component_labels text[] default null,
  p_estimated_total_brl_low numeric default null,
  p_estimated_total_brl_high numeric default null
)
returns uuid
language plpgsql
security definer set search_path = 'public'
as $function$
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

  if p_quotation_type = 'PROTECTED' and p_protection_premium_jpy is null then
    raise exception 'A protected quotation requires a protection premium';
  end if;

  insert into public.quotations (
    request_id, product_price_jpy, domestic_shipping_jpy, service_fee_jpy,
    estimated_intl_shipping_jpy, estimated_import_tax_brl, exchange_rate_used,
    estimated_total_brl, expected_purchase_date, expected_delivery_date, created_by,
    quotation_type, protection_premium_jpy, guaranteed_component_labels,
    variable_component_labels, estimated_total_brl_low, estimated_total_brl_high
  )
  values (
    p_request_id, p_product_price_jpy, p_domestic_shipping_jpy, p_service_fee_jpy,
    p_estimated_intl_shipping_jpy, p_estimated_import_tax_brl, p_exchange_rate_used,
    p_estimated_total_brl, p_expected_purchase_date, p_expected_delivery_date, auth.uid(),
    p_quotation_type, p_protection_premium_jpy, p_guaranteed_component_labels,
    p_variable_component_labels, p_estimated_total_brl_low, p_estimated_total_brl_high
  )
  returning id into v_quotation_id;

  update public.personal_shopping_requests
  set status = 'QUOTED', updated_at = now()
  where id = p_request_id;

  return v_quotation_id;
end;
$function$;
