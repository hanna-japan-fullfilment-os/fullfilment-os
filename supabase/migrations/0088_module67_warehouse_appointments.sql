-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 67: Warehouse Appointment and
-- Pickup
--
-- Section 48: "For customers visiting Japan or local business buyers,
-- allow: warehouse pickup, appointment scheduling, identity
-- verification, item handover, local Japanese delivery, delivery to
-- a hotel, delivery to an airport service, delivery to a temporary
-- residence. This expands the warehouse beyond international
-- forwarding."
--
-- A real departure from the "always ship internationally to Brazil"
-- assumption every prior module has made — the existing package_status
-- enum has no value representing "picked up or delivered locally in
-- Japan without international shipping," so PICKED_UP_LOCALLY is
-- added as a genuine new terminal status, not overloaded onto SHIPPED
-- (which would misrepresent what actually happened).
-- =====================================================================

-- The new PICKED_UP_LOCALLY package_status value was added in the
-- prior migration (0087_module67_package_status_enum.sql) — Postgres
-- cannot use a newly-added enum value in the same transaction that
-- adds it.

create type public.appointment_type as enum ('PICKUP', 'LOCAL_DELIVERY');
create type public.appointment_status as enum ('REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');
create type public.local_delivery_destination_type as enum ('HOTEL', 'AIRPORT', 'TEMPORARY_RESIDENCE');

create table public.warehouse_appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  appointment_type public.appointment_type not null,
  scheduled_at timestamptz not null,
  status public.appointment_status not null default 'REQUESTED',
  delivery_destination_type public.local_delivery_destination_type,
  delivery_address text,
  identity_verification_method text,
  notes text,
  completed_by uuid references public.profiles (id),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.warehouse_appointments enable row level security;

create policy "warehouse_appointments: customer full access to own"
  on public.warehouse_appointments for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "warehouse_appointments: staff full access"
  on public.warehouse_appointments for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.appointment_packages (
  appointment_id uuid not null references public.warehouse_appointments (id) on delete cascade,
  package_id uuid not null references public.packages (id) on delete cascade,
  primary key (appointment_id, package_id)
);

alter table public.appointment_packages enable row level security;

create policy "appointment_packages: customer reads own via appointment"
  on public.appointment_packages for select
  using (
    exists (
      select 1 from public.warehouse_appointments a
      where a.id = appointment_id and a.customer_id = (select auth.uid())
    )
  );

create policy "appointment_packages: customer manages own via appointment"
  on public.appointment_packages for insert
  with check (
    exists (
      select 1 from public.warehouse_appointments a
      where a.id = appointment_id and a.customer_id = (select auth.uid()) and a.status = 'REQUESTED'
    )
  );

create policy "appointment_packages: staff full access"
  on public.appointment_packages for all
  using (public.is_staff())
  with check (public.is_staff());

-- Staff-only real action — enforced inside the function itself, not
-- just by RLS, since a customer calling this directly would let them
-- falsely certify their own in-person pickup without ever visiting
-- the warehouse or having their identity actually verified. Confirms
-- identity verification happened and genuinely updates every linked
-- package's status — for PICKUP, PICKED_UP_LOCALLY (a real, distinct
-- outcome from international SHIPPED); LOCAL_DELIVERY packages are
-- left as-is here, since local courier delivery to a hotel/airport/
-- temporary residence is a distinct real-world event this pass
-- doesn't attempt to model with its own tracking (see the README for
-- what's honestly not built).
create function public.complete_warehouse_appointment(
  p_appointment_id uuid,
  p_identity_verification_method text
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_appointment_type public.appointment_type;
begin
  if not public.is_staff() then
    raise exception 'Only staff can complete a warehouse appointment';
  end if;

  select appointment_type into v_appointment_type
  from public.warehouse_appointments where id = p_appointment_id;

  if v_appointment_type is null then
    raise exception 'Appointment not found';
  end if;

  update public.warehouse_appointments
  set status = 'COMPLETED', identity_verification_method = p_identity_verification_method,
      completed_by = auth.uid(), completed_at = now()
  where id = p_appointment_id;

  if v_appointment_type = 'PICKUP' then
    update public.packages
    set status = 'PICKED_UP_LOCALLY'
    where id in (select package_id from public.appointment_packages where appointment_id = p_appointment_id);
  end if;
end;
$$;
