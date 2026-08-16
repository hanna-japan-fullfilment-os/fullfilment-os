-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 24 (bugfix): the service layer
-- assumed a customer could update packages.requested_inspection_tier
-- directly and RLS would scope it correctly. It doesn't — the only
-- customer UPDATE policy on packages requires status = 'EXPECTED',
-- which defeats the purpose (inspections are relevant for ARRIVED/
-- INSPECTION/STORED packages, not ones that haven't arrived yet).
-- Caught by testing this live against the database, not by review.
--
-- Fixed with a SECURITY DEFINER function instead of a broader RLS
-- policy — consistent with how every other state transition in this
-- codebase works (Module 6 onward), and avoids the column-scoping
-- problem a broader row-level UPDATE policy would have: a policy
-- permissive enough to allow this one field would also let a customer
-- update any other field on their own package via a raw API call.
-- =====================================================================

create function public.request_inspection_tier(
  p_package_id uuid,
  p_tier public.inspection_tier
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid;
  v_status public.package_status;
begin
  select customer_id, status into v_customer_id, v_status
  from public.packages where id = p_package_id;

  if v_customer_id is null then
    raise exception 'Package not found';
  end if;

  if v_customer_id <> auth.uid() then
    raise exception 'Not authorized for this package';
  end if;

  if v_status not in ('ARRIVED', 'INSPECTION', 'STORED') then
    raise exception 'Inspection can only be requested for a package already at the warehouse — this one is %', v_status;
  end if;

  update public.packages
  set requested_inspection_tier = p_tier
  where id = p_package_id;
end;
$$;
