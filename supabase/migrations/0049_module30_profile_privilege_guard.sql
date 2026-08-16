-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 30 (security fix): the existing
-- "profiles: update own" RLS policy (from earlier in this build) has
-- no column restriction — it lets a customer update ANY column on
-- their own row, including membership_tier and
-- loyalty_points_balance. Discovered while building this module, not
-- by the customer exploiting it: a customer could otherwise set their
-- own tier to CONCIERGE or inflate their points balance directly via
-- the Supabase client, bypassing the whole point of Module 30's
-- staff-controlled tier/points system.
--
-- Postgres RLS can't restrict which COLUMNS a policy applies to
-- directly (same limitation noted in Module 24's inspection-tier fix)
-- — the correct fix is a trigger that specifically rejects changes to
-- these two privileged fields unless the caller is staff, without
-- touching the broader "customers can edit their own name/address"
-- policy everything else in this codebase already depends on.
-- =====================================================================

create or replace function public.guard_privileged_profile_fields()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- pg_trigger_depth() > 1 means this UPDATE was issued from WITHIN
  -- another trigger — specifically, apply_loyalty_transaction (Module
  -- 30) cascading a balance update after a legitimate ledger entry,
  -- itself only insertable by staff or a SECURITY DEFINER function
  -- like mark_shipment_paid. A raw client UPDATE hitting profiles
  -- directly runs at depth 1. This lets the system's own cascaded
  -- updates through while still blocking a customer setting these
  -- fields directly via their own client call.
  if (new.membership_tier is distinct from old.membership_tier
      or new.loyalty_points_balance is distinct from old.loyalty_points_balance)
     and not public.is_staff()
     and pg_trigger_depth() <= 1 then
    raise exception 'membership_tier and loyalty_points_balance can only be changed by staff';
  end if;

  return new;
end;
$$;

create trigger guard_privileged_profile_fields_trigger
  before update on public.profiles
  for each row execute procedure public.guard_privileged_profile_fields();
