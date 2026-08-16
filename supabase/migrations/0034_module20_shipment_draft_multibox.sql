-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 20 (continued): create_shipment_draft
-- reads from job_boxes (potentially several rows) instead of a single
-- consolidation_jobs.box_id, sums actual and dimensional weight across
-- every box for the rate lookup, and copies the box breakdown into
-- shipment_boxes for label generation to read later.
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
  v_country text;
  v_actual_weight_g integer;
  v_dimensional_weight_g integer;
  v_billable_weight_g integer;
  v_box_count integer;
  v_price_jpy integer;
  v_declared_value integer;
  v_service_level text;
  v_shipment_id uuid;
  v_job_box record;
  v_box_dimensional_g integer;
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

  select count(*) into v_box_count from public.job_boxes where job_id = p_job_id;
  if v_box_count = 0 then
    raise exception 'No boxes recorded for this job — it was not packed through confirm_packing';
  end if;

  -- Sum actual weight, and separately sum each box's OWN dimensional
  -- weight (not one dimensional weight computed from a combined
  -- volume) — this matches how carriers actually calculate
  -- multi-piece dimensional weight: per-box, then summed, since boxes
  -- don't combine into one larger effective volume just because
  -- they're shipped together.
  select coalesce(sum(actual_weight_kg), 0) * 1000 into v_actual_weight_g
  from public.job_boxes where job_id = p_job_id;

  v_dimensional_weight_g := 0;
  for v_job_box in
    select jb.actual_weight_kg, b.length_cm, b.width_cm, b.height_cm
    from public.job_boxes jb
    join public.boxes b on b.id = jb.box_id
    where jb.job_id = p_job_id
  loop
    v_box_dimensional_g := round((v_job_box.length_cm * v_job_box.width_cm * v_job_box.height_cm / 5000.0) * 1000);
    v_dimensional_weight_g := v_dimensional_weight_g + v_box_dimensional_g;
  end loop;

  v_actual_weight_g := round(v_actual_weight_g);
  v_billable_weight_g := greatest(v_actual_weight_g, v_dimensional_weight_g);

  select price_jpy into v_price_jpy
  from public.shipping_rates
  where carrier = p_carrier
    and destination_country ilike v_country
    and weight_min_g <= v_billable_weight_g
    and weight_max_g >= v_billable_weight_g
  order by price_jpy asc
  limit 1;

  if v_price_jpy is null then
    raise exception 'No shipping rate available for % to % at % g (billable weight, % box(es))', p_carrier, v_country, v_billable_weight_g, v_box_count;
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
    price_jpy, declared_value_jpy, weight_g, customs_purpose,
    dimensional_weight_g, box_count
  )
  values (
    v_customer_id, p_job_id, p_carrier, v_service_level,
    v_price_jpy, v_declared_value, v_actual_weight_g, p_customs_purpose,
    v_dimensional_weight_g, v_box_count
  )
  returning id into v_shipment_id;

  -- Copy the box breakdown so label generation (and anyone displaying
  -- the shipment later) doesn't need to reach back to job_boxes, which
  -- is conceptually about the JOB, not the shipment that came from it.
  insert into public.shipment_boxes (shipment_id, box_id, sequence, actual_weight_kg, dimensional_weight_g)
  select
    v_shipment_id,
    jb.box_id,
    jb.sequence,
    jb.actual_weight_kg,
    round((b.length_cm * b.width_cm * b.height_cm / 5000.0) * 1000)
  from public.job_boxes jb
  join public.boxes b on b.id = jb.box_id
  where jb.job_id = p_job_id;

  return v_shipment_id;
end;
$$;
