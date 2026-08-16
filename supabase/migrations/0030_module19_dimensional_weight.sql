-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 19 (continued): dimensional
-- weight, calculated for real.
--
-- shipments.dimensional_weight_g has existed since Module 17 as a
-- column with nothing computing it. Real carriers (DHL/FedEx
-- especially) bill on whichever is HIGHER — actual weight or
-- dimensional weight — not just actual weight. A system that only
-- ever looks up rates by actual weight is structurally unable to
-- predict real shipping cost correctly for a light-but-bulky box.
--
-- Formula: (L_cm × W_cm × H_cm) / 5000 = dimensional weight in kg —
-- the standard IATA volumetric divisor used for air freight by DHL,
-- FedEx, and Japan Post EMS alike. Surface/sea shipments sometimes use
-- a different divisor, but this codebase's shipping_rates table has no
-- concept of a per-carrier divisor yet — 5000 is used uniformly, which
-- is correct for air services (the large majority of what this
-- platform ships) and a reasonable, clearly-documented simplification
-- for surface.
-- =====================================================================

create or replace function public.create_shipment_draft(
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
  v_box public.boxes%rowtype;
  v_country text;
  v_actual_weight_g integer;
  v_dimensional_weight_g integer;
  v_billable_weight_g integer;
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

  v_actual_weight_g := round(v_job.actual_weight_kg * 1000);

  -- Dimensional weight from the box actually used at packing time
  -- (Module 9), not a catalog default recomputed later — the box
  -- chosen at confirm_packing is the real, physical box.
  if v_job.box_id is not null then
    select * into v_box from public.boxes where id = v_job.box_id;
    if v_box.id is not null then
      v_dimensional_weight_g := round((v_box.length_cm * v_box.width_cm * v_box.height_cm / 5000.0) * 1000);
    end if;
  end if;

  v_billable_weight_g := greatest(v_actual_weight_g, coalesce(v_dimensional_weight_g, 0));

  select price_jpy into v_price_jpy
  from public.shipping_rates
  where carrier = p_carrier
    and destination_country ilike v_country
    and weight_min_g <= v_billable_weight_g
    and weight_max_g >= v_billable_weight_g
  order by price_jpy asc
  limit 1;

  if v_price_jpy is null then
    raise exception 'No shipping rate available for % to % at % g (billable weight)', p_carrier, v_country, v_billable_weight_g;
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
    price_jpy, declared_value_jpy, weight_g, box_id, customs_purpose,
    dimensional_weight_g
  )
  values (
    v_customer_id, p_job_id, p_carrier, v_service_level,
    v_price_jpy, v_declared_value, v_actual_weight_g, v_job.box_id, p_customs_purpose,
    v_dimensional_weight_g
  )
  returning id into v_shipment_id;

  return v_shipment_id;
end;
$$;
