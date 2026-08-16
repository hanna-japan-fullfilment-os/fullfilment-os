-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 35 (bugfix): the original
-- price_observations SELECT policy was staff-only, but Postgres RLS
-- requires INSERT ... RETURNING to also satisfy the table's SELECT
-- policy, since RETURNING is a read of the just-written row. Any
-- customer-initiated insert using Supabase's common .insert().select()
-- client pattern would have silently failed with a policy violation —
-- caught by testing a real insert with RETURNING, not by review.
--
-- Fixed by allowing any authenticated read, not just staff — the data
-- itself (a product name and a price) carries no customer PII, and
-- Section 16 itself wants price intelligence to be customer-visible
-- anyway (its own example message is addressed to the customer, not
-- an internal dashboard).
-- =====================================================================

drop policy if exists "price_observations: staff read all" on public.price_observations;

create policy "price_observations: authenticated read all"
  on public.price_observations for select
  using ((select auth.uid()) is not null);
