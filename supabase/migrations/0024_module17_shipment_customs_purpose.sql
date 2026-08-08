-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 17 (continued): customs purpose
-- collected at checkout.
--
-- create_shipment_draft's signature changes (adds a third parameter
-- with a default), so the old 2-argument version is dropped first
-- rather than left alongside a new overload — there should only ever
-- be one create_shipment_draft.
-- =====================================================================

drop function if exists public.create_shipment_draft(uuid, public.shipping_carrier);

create function public.create_shipment_draft(
  p_job_id uuid,
  p_carrier public.shipping_carrier,
  p_customs_purpose public.customs_purpose default 'SALE_OF_GOODS'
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
    price_jpy, declared_value_jpy, weight_g, box_id, customs_purpose
  )
  values (
    v_customer_id, p_job_id, p_carrier, v_service_level,
    v_price_jpy, v_declared_value, v_weight_g, v_job.box_id, p_customs_purpose
  )
  returning id into v_shipment_id;

  return v_shipment_id;
end;
$$;
