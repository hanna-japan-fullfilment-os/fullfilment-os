-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 14: Label Printing & Notifications
--
-- Printing: a cloud-hosted web app cannot talk to a printer sitting on
-- a warehouse LAN. Two real things instead of one fake thing:
--   1. print_jobs — a queue staff enqueue into today, that a genuine
--      local agent (see /local-print-agent in the repo) can poll using
--      a dedicated staff account and supabase-js, entirely outside this
--      Next.js app.
--   2. Right now, before any agent exists, staff can open the label PDF
--      directly and print it through their browser's own print dialog —
--      which is how a lot of real small shipping operations actually
--      print thermal labels day to day.
-- =====================================================================

create type public.print_document_type as enum ('LABEL', 'PACKING_SLIP');
create type public.print_job_status as enum ('PENDING', 'PRINTED', 'FAILED');

create table public.print_jobs (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  document_type public.print_document_type not null,
  document_path text not null,
  status public.print_job_status not null default 'PENDING',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  printed_at timestamptz
);

alter table public.print_jobs enable row level security;

create policy "print_jobs: staff read all"
  on public.print_jobs for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "print_jobs: staff insert"
  on public.print_jobs for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- Staff (including a dedicated staff account used by the local print
-- agent — see /local-print-agent) can update job status, e.g. once a
-- physical print completes.
create policy "print_jobs: staff update"
  on public.print_jobs for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create index print_jobs_status_idx on public.print_jobs (status);

-- ---------------------------------------------------------------------
-- Shipped / delivered timestamps and transitions.
-- ---------------------------------------------------------------------
alter table public.shipments
  add column shipped_at timestamptz,
  add column delivered_at timestamptz;

create function public.mark_shipment_shipped(p_shipment_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_is_staff boolean;
  v_status public.shipment_status;
begin
  select exists(
    select 1 from public.profiles where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;
  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  select status into v_status from public.shipments where id = p_shipment_id;
  if v_status is null then
    raise exception 'Shipment not found';
  end if;
  if v_status <> 'LABEL_CREATED' then
    raise exception 'A label must exist before marking a shipment shipped — it is %', v_status;
  end if;

  update public.shipments
  set status = 'SHIPPED', shipped_at = now()
  where id = p_shipment_id;
end;
$$;

-- No real carrier webhook or tracking-status polling exists (spec:
-- "if carrier webhook/polling available" — it isn't, here), so this is
-- a manual staff action until a real Japan Post/DHL/FedEx tracking
-- integration exists to automate it.
create function public.mark_shipment_delivered(p_shipment_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_is_staff boolean;
  v_status public.shipment_status;
begin
  select exists(
    select 1 from public.profiles where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;
  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  select status into v_status from public.shipments where id = p_shipment_id;
  if v_status is null then
    raise exception 'Shipment not found';
  end if;
  if v_status <> 'SHIPPED' then
    raise exception 'A shipment must be marked shipped before it can be marked delivered — it is %', v_status;
  end if;

  update public.shipments
  set status = 'DELIVERED', delivered_at = now()
  where id = p_shipment_id;
end;
$$;
