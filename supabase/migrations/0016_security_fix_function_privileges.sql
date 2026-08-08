-- =====================================================================
-- Hanna Japan Fulfillment OS — Security fix, found by running the
-- full migration set against a real Supabase project and testing it.
--
-- CRITICAL: promote_to_admin(text) had no internal authorization check.
-- Postgres grants EXECUTE on newly-created functions to the PUBLIC
-- pseudo-role by default, which anon and authenticated inherit through
-- regardless of what's granted/revoked from them individually. That
-- meant ANY signed-up customer could call
-- supabase.rpc('promote_to_admin', { target_email: 'their-own-email' })
-- from the browser and become an admin. This was caught by actually
-- querying live grants (information_schema.routine_privileges /
-- has_function_privilege) against a real project — it does not show up
-- in TypeScript, ESLint, or a Next.js build, since none of those know
-- anything about Postgres privilege grants.
--
-- Also revoked here: generate_warehouse_code() (no internal check
-- either — lower risk since it only advances a sequence, but no reason
-- for it to be public), and the three trigger functions
-- (handle_new_user, handle_new_customer_profile,
-- prevent_profile_role_self_escalation) which have no legitimate reason
-- to be in the public RPC surface at all — Postgres already refuses to
-- call RETURNS TRIGGER functions outside trigger context, so this is
-- defense-in-depth, not fixing an exploitable gap on its own.
--
-- The fix is REVOKE ... FROM PUBLIC specifically, not just
-- REVOKE ... FROM anon, authenticated — revoking from those two
-- individually does NOT remove the inherited grant from PUBLIC, which
-- is an easy mistake to make and worth calling out for whoever edits
-- these grants later.
-- =====================================================================

revoke execute on function public.promote_to_admin(text) from public;
revoke execute on function public.generate_warehouse_code() from public;
revoke execute on function public.handle_new_user() from public;
revoke execute on function public.handle_new_customer_profile() from public;
revoke execute on function public.prevent_profile_role_self_escalation() from public;
