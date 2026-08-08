-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 6: Consolidation Engine
--
-- Combining packages is a multi-row operation with real business rules
-- (ownership, status eligibility, no double-booking a package into two
-- jobs) that need to happen atomically. Rather than trusting the app
-- layer to check-then-write correctly, the rules live in two Postgres
-- functions and the tables have NO direct insert/update policies for
-- customers or staff — every mutation goes through
-- create_consolidation_job / cancel_consolidation_job, which check
-- auth.uid() themselves. This is the same pattern as
-- regenerate_warehouse_code in Module 2.
-- =====================================================================

create type public.consolidation_status as enum (
  'REQUESTED',  -- customer asked to combine these packages
  'PACKING',    -- staff has started boxing them (Module 9)
  'PACKED',     -- boxed and weighed, ready for the shipping step
  'CANCELLED'
);

create table public.consolidation_jobs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  status public.consolidation_status not null default 'REQUESTED',
  created_at timestamptz not null default now(),
  packed_at timestamptz
);

create table public.consolidation_job_packages (
  job_id uuid not null references public.consolidation_jobs (id) on delete cascade,
  package_id uuid not null references public.packages (id) on delete cascade,
  primary key (job_id, package_id)
);

alter table public.consolidation_jobs enable row level security;
alter table public.consolidation_job_packages enable row level security;

-- Read-only policies. There are deliberately no insert/update policies
-- here — all writes go through the SECURITY DEFINER functions below,
-- which enforce ownership and status rules that RLS alone can't express
-- across a multi-row selection.
create policy "consolidation_jobs: read own"
  on public.consolidation_jobs for select
  using (auth.uid() = customer_id);

create policy "consolidation_jobs: staff read all"
  on public.consolidation_jobs for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "consolidation_job_packages: read own"
  on public.consolidation_job_packages for select
  using (
    exists (
      select 1 from public.consolidation_jobs j
      where j.id = job_id and j.customer_id = auth.uid()
    )
  );

create policy "consolidation_job_packages: staff read all"
  on public.consolidation_job_packages for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- ---------------------------------------------------------------------
-- create_consolidation_job: validates every package is (a) owned by the
-- caller and (b) currently STORED, then atomically creates the job,
-- links the packages, and flips them to CONSOLIDATING. A package that's
-- already CONSOLIDATING in another job simply fails the STORED check —
-- that's what prevents double-booking, no separate lock needed.
-- ---------------------------------------------------------------------
create function public.create_consolidation_job(p_package_ids uuid[])
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid := auth.uid();
  v_job_id uuid;
  v_eligible_count int;
begin
  if v_customer_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_package_ids is null or array_length(p_package_ids, 1) < 2 then
    raise exception 'Select at least two packages to consolidate';
  end if;

  select count(*) into v_eligible_count
  from public.packages
  where id = any(p_package_ids)
    and customer_id = v_customer_id
    and status = 'STORED';

  if v_eligible_count <> array_length(p_package_ids, 1) then
    raise exception 'One or more selected packages are not eligible — they may not be yours, or may already be in another job';
  end if;

  insert into public.consolidation_jobs (customer_id, status)
  values (v_customer_id, 'REQUESTED')
  returning id into v_job_id;

  insert into public.consolidation_job_packages (job_id, package_id)
  select v_job_id, unnest(p_package_ids);

  update public.packages
  set status = 'CONSOLIDATING'
  where id = any(p_package_ids);

  return v_job_id;
end;
$$;

-- ---------------------------------------------------------------------
-- cancel_consolidation_job: only while still REQUESTED (once staff has
-- started packing in Module 9, it's too late to unwind from the
-- customer side). Reverts every linked package back to STORED.
-- ---------------------------------------------------------------------
create function public.cancel_consolidation_job(p_job_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_caller_id uuid := auth.uid();
  v_job_customer_id uuid;
  v_job_status public.consolidation_status;
  v_is_staff boolean;
begin
  select customer_id, status into v_job_customer_id, v_job_status
  from public.consolidation_jobs
  where id = p_job_id;

  if v_job_customer_id is null then
    raise exception 'Job not found';
  end if;

  select exists(
    select 1 from public.profiles
    where id = v_caller_id and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;

  if v_job_customer_id <> v_caller_id and not v_is_staff then
    raise exception 'Not authorized to cancel this job';
  end if;

  if v_job_status <> 'REQUESTED' then
    raise exception 'Only requested jobs can be cancelled — this one is already %', v_job_status;
  end if;

  update public.packages
  set status = 'STORED'
  where id in (
    select package_id from public.consolidation_job_packages where job_id = p_job_id
  );

  update public.consolidation_jobs
  set status = 'CANCELLED'
  where id = p_job_id;
end;
$$;
