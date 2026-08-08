-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 13: Japan Post API Integration
--
-- Two gaps get closed here before shipment creation is even possible:
-- profiles never captured a real destination address (only country),
-- and shipments never had anywhere to put a tracking number or label.
-- The actual Japan Post API call is stubbed (see src/lib/japan-post.ts)
-- since there are no sandbox credentials available — but the fields,
-- storage, and enforcement below are real.
-- =====================================================================

alter table public.profiles
  add column address_line1 text,
  add column city text,
  add column postal_code text;

alter table public.shipments
  add column tracking_number text,
  add column label_url text,          -- stores a storage OBJECT PATH, not a public URL — see note below
  add column packing_slip_url text,   -- same
  add column japan_post_shipment_id text,
  add column api_status text;

-- ---------------------------------------------------------------------
-- Security hardening, unrelated to Japan Post itself: Module 1's
-- "profiles: update own" policy has no column-level restriction, which
-- means a crafted request could try to set role = 'ADMIN' on one's own
-- row. RLS is row-level, not column-level, so the fix is a trigger:
-- silently revert any role change made by a non-admin, rather than
-- trusting every future update call site to never accidentally pass
-- role through. Caught now because this migration already touches
-- profiles for the address fields above.
-- ---------------------------------------------------------------------
create function public.prevent_profile_role_self_escalation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.role <> old.role then
    if not exists (
      select 1 from public.profiles where id = auth.uid() and role = 'ADMIN'
    ) then
      new.role := old.role;
    end if;
  end if;
  return new;
end;
$$;

create trigger prevent_role_self_escalation
  before update on public.profiles
  for each row execute procedure public.prevent_profile_role_self_escalation();

-- ---------------------------------------------------------------------
-- Private document storage for labels and packing slips. Unlike
-- package-photos (Module 4), this bucket is NOT public — these
-- documents contain a customer's home address, so only staff can read
-- or write them. The app fetches short-lived signed URLs at render
-- time rather than storing a permanent public link, which is why the
-- `label_url`/`packing_slip_url` columns actually hold a storage path,
-- not a URL, despite the column name (kept for consistency with the
-- Module 13 spec's field list).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('shipping-documents', 'shipping-documents', false)
on conflict (id) do nothing;

create policy "shipping-documents: staff read"
  on storage.objects for select
  using (
    bucket_id = 'shipping-documents'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "shipping-documents: staff upload"
  on storage.objects for insert
  with check (
    bucket_id = 'shipping-documents'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "shipping-documents: staff update"
  on storage.objects for update
  using (
    bucket_id = 'shipping-documents'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- ---------------------------------------------------------------------
-- mark_label_created: the only way a shipment records a tracking number
-- and moves to LABEL_CREATED. This is where the precondition flagged in
-- Module 12's notes gets actually enforced, not just displayed as a
-- warning: a customs declaration must exist AND have
-- needs_manual_review = false, checked here at the database, so no UI
-- bug or skipped check can let a label get created against an
-- unreviewed declaration.
-- ---------------------------------------------------------------------
create function public.mark_label_created(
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

  select needs_manual_review into v_needs_review
  from public.customs_declarations
  where shipment_id = p_shipment_id;

  if v_needs_review is null then
    raise exception 'No customs declaration exists for this shipment yet — generate one first';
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
