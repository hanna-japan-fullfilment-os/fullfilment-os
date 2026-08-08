-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 15: Automation & AI Layer
--
-- Per the spec: rules-based automation first, AI second, and the AI
-- layer stays advisory only. This migration covers the rules-based
-- half that needs schema — a human-maintained, versioned list of
-- prohibited items (spec's own wording) that gets checked during
-- customs declaration generation, with real enforcement at label
-- creation, since shipping an actually-prohibited item is a compliance
-- issue, not just incomplete data.
-- =====================================================================

create table public.prohibited_items (
  id uuid primary key default gen_random_uuid(),
  destination_country text not null,
  item_pattern text not null,
  reason text not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.prohibited_items enable row level security;

create policy "prohibited_items: staff read all"
  on public.prohibited_items for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- Admin-only writes: this list has real compliance consequences (see
-- mark_label_created below), so it's a business decision, not an
-- operational one — same posture as the box catalog, not the more
-- permissive product catalog.
create policy "prohibited_items: admin insert"
  on public.prohibited_items for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "prohibited_items: admin update"
  on public.prohibited_items for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "prohibited_items: admin delete"
  on public.prohibited_items for delete
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

-- A couple of illustrative starting examples — real deployments need a
-- real, actively-maintained list per destination country's actual
-- customs restrictions. These are not a substitute for that.
insert into public.prohibited_items (destination_country, item_pattern, reason) values
  ('Brazil', '%lithium battery%', 'Loose lithium batteries typically require special handling/declaration for this destination'),
  ('Brazil', '%perfume%', 'Aerosols and flammable liquids are commonly restricted in postal shipments');

-- ---------------------------------------------------------------------
-- customs_declarations gets a distinct compliance flag, separate from
-- needs_manual_review (which just means "missing data"). A prohibited
-- item is a different kind of problem — this one should block shipping
-- outright, not just prompt a data cleanup.
-- ---------------------------------------------------------------------
alter table public.customs_declarations
  add column has_prohibited_items boolean not null default false;

-- ---------------------------------------------------------------------
-- mark_label_created now also blocks on has_prohibited_items — same
-- signature as Module 13's version, so this is a straight replace.
-- ---------------------------------------------------------------------
create or replace function public.mark_label_created(
  p_shipment_id uuid,
  p_tracking_number text,
  p_label_url text,
  p_packing_slip_url text,
  p_japan_post_shipment_id text,
  p_api_status text
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_is_staff boolean;
  v_status public.shipment_status;
  v_needs_review boolean;
  v_has_prohibited_items boolean;
begin
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  ) into v_is_staff;

  if not v_is_staff then
    raise exception 'Staff access required';
  end if;

  select status into v_status from public.shipments where id = p_shipment_id;
  if v_status is null then
    raise exception 'Shipment not found';
  end if;
  if v_status <> 'PAID' then
    raise exception 'Shipment must be PAID before a label can be created — it is %', v_status;
  end if;

  select needs_manual_review, has_prohibited_items into v_needs_review, v_has_prohibited_items
  from public.customs_declarations
  where shipment_id = p_shipment_id;

  if v_needs_review is null then
    raise exception 'No customs declaration exists for this shipment yet — generate one first';
  end if;
  if v_has_prohibited_items then
    raise exception 'This shipment contains an item flagged as prohibited for its destination — it cannot be shipped as-is';
  end if;
  if v_needs_review then
    raise exception 'Customs declaration still needs manual review — resolve that before creating a label';
  end if;

  update public.shipments
  set tracking_number = p_tracking_number,
      label_url = p_label_url,
      packing_slip_url = p_packing_slip_url,
      japan_post_shipment_id = p_japan_post_shipment_id,
      api_status = p_api_status,
      status = 'LABEL_CREATED'
  where id = p_shipment_id;
end;
$$;
