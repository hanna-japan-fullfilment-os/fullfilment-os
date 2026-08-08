-- =====================================================================
-- Hanna Japan Fulfillment OS — Security fix, found by running the
-- full migration set against a real Supabase project and testing it.
--
-- The prevent_role_self_escalation trigger (from Module 13) fired on
-- EVERY update to profiles.role, including updates made via direct
-- Postgres access (SQL editor, migrations, and promote_to_admin
-- itself) — where auth.uid() is null because there's no JWT-based
-- session at all. Since no admin exists yet on a fresh project, the
-- trigger's check "is the caller an admin?" always failed for that
-- null-auth.uid() case, so it silently reverted every role change back
-- to its old value — INCLUDING calls to promote_to_admin, which is
-- specifically the function meant to create your first admin. The
-- documented bootstrap path in this README was, as originally written,
-- a permanent no-op.
--
-- This was caught by actually calling promote_to_admin against a real
-- database and checking whether the role actually changed — it doesn't
-- show up in any static check, since the bug is about runtime trigger
-- behavior under a specific auth context.
--
-- The fix: the trigger's threat model is specifically "a JWT-
-- authenticated user trying to change their own role through the REST
-- API" — it should only run that check when there's an actual
-- authenticated actor (auth.uid() is not null) to evaluate. Direct
-- Postgres access already bypasses RLS and has full control regardless,
-- so the trigger has no business intercepting it.
-- =====================================================================

create or replace function public.prevent_profile_role_self_escalation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is not null and new.role <> old.role then
    if not exists (
      select 1 from public.profiles where id = auth.uid() and role = 'ADMIN'
    ) then
      new.role := old.role;
    end if;
  end if;
  return new;
end;
$$;
