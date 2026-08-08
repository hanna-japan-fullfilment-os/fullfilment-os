-- =====================================================================
-- Hanna Japan Fulfillment OS — Performance fix, found via Supabase's
-- performance advisor after the security fixes in 0016-0018.
--
-- Policies that reference auth.uid() directly get re-evaluated by
-- Postgres's planner on every row. Wrapping it as (select auth.uid())
-- turns it into a cacheable initplan, evaluated once per statement
-- instead of once per row — matters once tables have real row counts,
-- not correctness-affecting at current scale. The is_staff()/is_admin()
-- helper functions from 0018 are unaffected — STABLE functions are
-- already cached correctly by the planner, only raw auth.uid() = x
-- checks needed this rewrite.
-- =====================================================================

drop policy "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles for select using ((select auth.uid()) = id);

drop policy "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles for update using ((select auth.uid()) = id);

drop policy "warehouse_accounts: read own" on public.warehouse_accounts;
create policy "warehouse_accounts: read own" on public.warehouse_accounts for select using ((select auth.uid()) = user_id);

drop policy "packages: read own" on public.packages;
create policy "packages: read own" on public.packages for select using ((select auth.uid()) = customer_id);

drop policy "packages: customer insert own expected" on public.packages;
create policy "packages: customer insert own expected" on public.packages for insert
  with check ((select auth.uid()) = customer_id and status = 'EXPECTED');

drop policy "packages: customer update own while expected" on public.packages;
create policy "packages: customer update own while expected" on public.packages for update
  using ((select auth.uid()) = customer_id and status = 'EXPECTED')
  with check ((select auth.uid()) = customer_id and status = 'EXPECTED');

drop policy "packages: customer delete own while expected" on public.packages;
create policy "packages: customer delete own while expected" on public.packages for delete
  using ((select auth.uid()) = customer_id and status = 'EXPECTED');

drop policy "consolidation_jobs: read own" on public.consolidation_jobs;
create policy "consolidation_jobs: read own" on public.consolidation_jobs for select using ((select auth.uid()) = customer_id);

drop policy "consolidation_job_packages: read own" on public.consolidation_job_packages;
create policy "consolidation_job_packages: read own" on public.consolidation_job_packages for select
  using (exists (select 1 from public.consolidation_jobs j where j.id = job_id and j.customer_id = (select auth.uid())));

drop policy "shipping_rates: any signed-in user can read" on public.shipping_rates;
create policy "shipping_rates: any signed-in user can read" on public.shipping_rates for select using ((select auth.uid()) is not null);

drop policy "shipments: read own" on public.shipments;
create policy "shipments: read own" on public.shipments for select using ((select auth.uid()) = customer_id);

drop policy "customs_declarations: customer read own" on public.customs_declarations;
create policy "customs_declarations: customer read own" on public.customs_declarations for select
  using (exists (select 1 from public.shipments s where s.id = shipment_id and s.customer_id = (select auth.uid())));

drop policy "receiving_events: staff insert own" on public.receiving_events;
create policy "receiving_events: staff insert own" on public.receiving_events for insert
  with check (staff_id = (select auth.uid()) and public.is_staff());

drop policy "print_jobs: staff insert" on public.print_jobs;
create policy "print_jobs: staff insert" on public.print_jobs for insert
  with check (created_by = (select auth.uid()) and public.is_staff());

drop policy "prohibited_items: admin insert" on public.prohibited_items;
create policy "prohibited_items: admin insert" on public.prohibited_items for insert
  with check (created_by = (select auth.uid()) and public.is_admin());
