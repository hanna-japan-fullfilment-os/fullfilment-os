-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 44 (bugfix): the "fellow
-- accepted members" policy on consolidation_group_members queried
-- that same table from within its own USING clause (checking "is the
-- current user an accepted member of this group" via a self-join on
-- consolidation_group_members). Postgres evaluates that subquery's own
-- rows subject to RLS too, which means evaluating the same policy
-- again to check the subquery — genuine infinite recursion. Caught
-- immediately: the very first real insert that could trigger policy
-- evaluation on this table failed with "infinite recursion detected,"
-- not a hypothetical concern found by re-reading the SQL.
--
-- Fixed with the standard pattern for this trap: a SECURITY DEFINER
-- helper function that checks membership status querying the table
-- WITHOUT being subject to that table's own RLS (since SECURITY
-- DEFINER runs as the function owner, bypassing RLS on the query
-- inside it), breaking the recursive cycle.
-- =====================================================================

create or replace function public.is_accepted_group_member(p_group_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.consolidation_group_members
    where group_id = p_group_id and customer_id = auth.uid() and status = 'ACCEPTED'
  );
$$;

drop policy "consolidation_group_members: fellow accepted members" on public.consolidation_group_members;
create policy "consolidation_group_members: fellow accepted members"
  on public.consolidation_group_members for select
  using (public.is_accepted_group_member(group_id));

-- The same self-referencing pattern exists in consolidation_groups'
-- and consolidation_group_contributions' policies (each queries
-- consolidation_group_members via a raw subquery) — while those don't
-- recurse into THEMSELVES the way the members table's own policy did,
-- they still hit the now-fixed policy on consolidation_group_members
-- during evaluation. Switching them to the same helper function is
-- cheaper (no repeated policy re-evaluation across three tables) and
-- consistent, not required to fix the actual recursion, but avoids
-- leaving three different spellings of the same check in place.
drop policy "consolidation_groups: member read" on public.consolidation_groups;
create policy "consolidation_groups: member read"
  on public.consolidation_groups for select
  using (public.is_accepted_group_member(id));

drop policy "consolidation_group_contributions: accepted member manage own" on public.consolidation_group_contributions;
create policy "consolidation_group_contributions: accepted member manage own"
  on public.consolidation_group_contributions for all
  using ((select auth.uid()) = customer_id and public.is_accepted_group_member(group_id))
  with check (
    (select auth.uid()) = customer_id
    and public.is_accepted_group_member(group_id)
    and exists (select 1 from public.packages p where p.id = package_id and p.customer_id = (select auth.uid()))
  );

drop policy "consolidation_group_contributions: fellow accepted members read" on public.consolidation_group_contributions;
create policy "consolidation_group_contributions: fellow accepted members read"
  on public.consolidation_group_contributions for select
  using (public.is_accepted_group_member(group_id));
