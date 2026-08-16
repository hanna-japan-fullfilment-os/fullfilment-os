-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 20 (continued): confirm_packing
-- now accepts an array of box assignments instead of exactly one box.
--
-- Old signature: confirm_packing(job_id, box_id, actual_weight_kg)
-- New signature: confirm_packing(job_id, box_assignments jsonb)
--   where box_assignments = [{"boxId": "...", "actualWeightKg": 1.2}, ...]
--
-- Old signature is dropped, not overloaded — same reasoning as the
-- create_shipment_draft signature change in Module 17: there should
-- only ever be one confirm_packing.
-- =====================================================================

drop function if exists public.confirm_packing(uuid, uuid, numeric);

create function public.confirm_packing(
  p_job_id uuid,
  p_box_assignments jsonb
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_status public.consolidation_status;
  v_is_staff boolean;
  v_assignment jsonb;
  v_sequence integer := 0;
  v_box_id uuid;
  v_weight numeric;
begin
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;

  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  if p_box_assignments is null or jsonb_array_length(p_box_assignments) = 0 then
    raise exception 'At least one box is required';
  end if;

  select status into v_status from public.consolidation_jobs where id = p_job_id;

  if v_status is null then
    raise exception 'Job not found';
  end if;

  if v_status <> 'PACKING' then
    raise exception 'Only jobs currently being packed can be confirmed — this one is %', v_status;
  end if;

  -- Validate every box exists and every weight is positive BEFORE
  -- inserting anything, so a bad entry partway through a multi-box
  -- list doesn't leave a half-inserted set of job_boxes rows.
  for v_assignment in select * from jsonb_array_elements(p_box_assignments)
  loop
    v_box_id := (v_assignment->>'boxId')::uuid;
    v_weight := (v_assignment->>'actualWeightKg')::numeric;

    if v_box_id is null then
      raise exception 'Each box assignment needs a boxId';
    end if;
    if v_weight is null or v_weight <= 0 then
      raise exception 'Each box assignment needs a positive actualWeightKg';
    end if;
    if not exists (select 1 from public.boxes where id = v_box_id) then
      raise exception 'Box % not found', v_box_id;
    end if;
  end loop;

  v_sequence := 0;
  for v_assignment in select * from jsonb_array_elements(p_box_assignments)
  loop
    v_sequence := v_sequence + 1;
    insert into public.job_boxes (job_id, box_id, sequence, actual_weight_kg)
    values (
      p_job_id,
      (v_assignment->>'boxId')::uuid,
      v_sequence,
      (v_assignment->>'actualWeightKg')::numeric
    );
  end loop;

  update public.consolidation_jobs
  set status = 'PACKED',
      packed_at = now()
  where id = p_job_id;

  update public.packages
  set status = 'READY_TO_SHIP'
  where id in (
    select package_id from public.consolidation_job_packages where job_id = p_job_id
  );
end;
$$;
