-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 44 (bugfix): the "member read"
-- policy on consolidation_groups was written in this module's own
-- migration file but never actually included in the applied SQL —
-- caught by checking the live database's actual policy list against
-- the migration file, not by assuming a written migration was applied
-- correctly. Without this, an accepted group member could see their
-- own membership row (consolidation_group_members) but not the group
-- itself — no name, no cost-allocation method, nothing to actually
-- show them.
-- =====================================================================

create policy "consolidation_groups: member read"
  on public.consolidation_groups for select
  using (
    exists (
      select 1 from public.consolidation_group_members m
      where m.group_id = id and m.customer_id = (select auth.uid()) and m.status = 'ACCEPTED'
    )
  );
