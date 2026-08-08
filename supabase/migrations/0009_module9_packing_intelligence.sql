-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 9: Packing Intelligence
--
-- The box-selection algorithm itself is a read-only suggestion (weight
-- and volume math), so it's implemented in TypeScript rather than SQL —
-- no need for the database to own logic that's just arithmetic over
-- data it already exposes via RLS. What DOES need database-level
-- enforcement is the actual packing transition, since Module 6 left
-- consolidation_jobs with no direct write policies for anyone. These
-- two functions are the only way a job moves from REQUESTED to PACKED.
-- =====================================================================

alter table public.consolidation_jobs
  add column box_id uuid references public.boxes (id),
  add column actual_weight_kg numeric;

-- ---------------------------------------------------------------------
-- start_packing: REQUESTED -> PACKING. Marks that a staff member has
-- begun working the job (mostly a visibility/queue signal — there's no
-- per-staff assignment tracking yet, just the status transition).
-- ---------------------------------------------------------------------
create function public.start_packing(p_job_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_status public.consolidation_status;
  v_is_staff boolean;
begin
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;

  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  select status into v_status from public.consolidation_jobs where id = p_job_id;

  if v_status is null then
    raise exception 'Job not found';
  end if;

  if v_status <> 'REQUESTED' then
    raise exception 'Only requested jobs can start packing — this one is already %', v_status;
  end if;

  update public.consolidation_jobs set status = 'PACKING' where id = p_job_id;
end;
$$;

-- ---------------------------------------------------------------------
-- confirm_packing: PACKING -> PACKED. Records the chosen box and the
-- actual weighed total, stamps packed_at, and moves every linked
-- package from CONSOLIDATING to READY_TO_SHIP in the same transaction.
-- ---------------------------------------------------------------------
create function public.confirm_packing(
  p_job_id uuid,
  p_box_id uuid,
  p_actual_weight_kg numeric
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_status public.consolidation_status;
  v_is_staff boolean;
begin
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;

  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  if p_actual_weight_kg is null or p_actual_weight_kg <= 0 then
    raise exception 'Actual weight must be greater than zero';
  end if;

  select status into v_status from public.consolidation_jobs where id = p_job_id;

  if v_status is null then
    raise exception 'Job not found';
  end if;

  if v_status <> 'PACKING' then
    raise exception 'Only jobs currently being packed can be confirmed — this one is %', v_status;
  end if;

  if not exists (select 1 from public.boxes where id = p_box_id) then
    raise exception 'Box not found';
  end if;

  update public.consolidation_jobs
  set status = 'PACKED',
      box_id = p_box_id,
      actual_weight_kg = p_actual_weight_kg,
      packed_at = now()
  where id = p_job_id;

  update public.packages
  set status = 'READY_TO_SHIP'
  where id in (
    select package_id from public.consolidation_job_packages where job_id = p_job_id
  );
end;
$$;
