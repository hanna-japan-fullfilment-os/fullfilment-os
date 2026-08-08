-- =====================================================================
-- Hanna Japan Fulfillment OS — Security fix, found by running the
-- full migration set against a real Supabase project and testing it.
-- This is the most serious bug found in the whole codebase.
--
-- Every "staff read all" / "admin insert/update/delete" policy across
-- every table in this schema (32 policies across 12 tables — profiles,
-- warehouse_accounts, packages, receiving_events, consolidation_jobs,
-- consolidation_job_packages, boxes, products, shipping_rates,
-- shipments, customs_declarations, customs_form_thresholds, print_jobs,
-- prohibited_items) checked authorization the same way:
--
--   exists (select 1 from public.profiles p
--           where p.id = auth.uid() and p.role in (...))
--
-- That inner SELECT is itself a query against `profiles`, which has RLS
-- enabled. Evaluating it re-triggers profiles' OWN select policies —
-- including "profiles: staff read all", which has the exact same
-- self-referential shape. Postgres detects the resulting infinite
-- recursion and raises:
--
--   ERROR: 42P17: infinite recursion detected in policy for relation
--   "profiles"
--
-- This was caught by actually running an authenticated query against
-- profiles (not as a superuser) against a real database — it is
-- invisible to TypeScript, ESLint, and `next build`, none of which
-- execute SQL or understand RLS at all. Had this shipped, essentially
-- every staff-facing and admin-facing feature in the app would have
-- been broken the first time a real signed-in non-superuser hit it —
-- this is as close to "the whole app doesn't work" as a bug gets while
-- still passing every check this codebase had before now.
--
-- THE FIX: SECURITY DEFINER helper functions. Because is_staff()/
-- is_admin() are owned by the same role that owns these tables (which
-- bypasses RLS on its own tables by default, since none of them use
-- FORCE ROW LEVEL SECURITY), the query INSIDE the function does not
-- re-trigger policy evaluation — breaking the recursion. This is the
-- standard, documented fix for this exact class of bug. Every affected
-- policy is dropped and recreated here to call these functions instead
-- of embedding the subquery directly.
-- =====================================================================

create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public.profiles where id = auth.uid() and role in ('WAREHOUSE', 'ADMIN')
  );
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public.profiles where id = auth.uid() and role = 'ADMIN'
  );
$$;

revoke execute on function public.is_staff() from public;
revoke execute on function public.is_admin() from public;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- profiles
drop policy "profiles: staff read all" on public.profiles;
create policy "profiles: staff read all" on public.profiles for select using (public.is_staff());

drop policy "profiles: admin update any" on public.profiles;
create policy "profiles: admin update any" on public.profiles for update using (public.is_admin());

drop policy "profiles: admin insert any" on public.profiles;
create policy "profiles: admin insert any" on public.profiles for insert with check (public.is_admin());

-- warehouse_accounts
drop policy "warehouse_accounts: staff read all" on public.warehouse_accounts;
create policy "warehouse_accounts: staff read all" on public.warehouse_accounts for select using (public.is_staff());

drop policy "warehouse_accounts: admin update status" on public.warehouse_accounts;
create policy "warehouse_accounts: admin update status" on public.warehouse_accounts for update using (public.is_admin());

-- packages
drop policy "packages: staff read all" on public.packages;
create policy "packages: staff read all" on public.packages for select using (public.is_staff());

drop policy "packages: staff insert any" on public.packages;
create policy "packages: staff insert any" on public.packages for insert with check (public.is_staff());

drop policy "packages: staff update all" on public.packages;
create policy "packages: staff update all" on public.packages for update using (public.is_staff());

-- receiving_events
drop policy "receiving_events: staff read all" on public.receiving_events;
create policy "receiving_events: staff read all" on public.receiving_events for select using (public.is_staff());

drop policy "receiving_events: staff insert own" on public.receiving_events;
create policy "receiving_events: staff insert own" on public.receiving_events for insert
  with check (staff_id = auth.uid() and public.is_staff());

-- consolidation_jobs
drop policy "consolidation_jobs: staff read all" on public.consolidation_jobs;
create policy "consolidation_jobs: staff read all" on public.consolidation_jobs for select using (public.is_staff());

-- consolidation_job_packages
drop policy "consolidation_job_packages: staff read all" on public.consolidation_job_packages;
create policy "consolidation_job_packages: staff read all" on public.consolidation_job_packages for select using (public.is_staff());

-- boxes
drop policy "boxes: staff read all" on public.boxes;
create policy "boxes: staff read all" on public.boxes for select using (public.is_staff());

drop policy "boxes: admin insert" on public.boxes;
create policy "boxes: admin insert" on public.boxes for insert with check (public.is_admin());

drop policy "boxes: admin update" on public.boxes;
create policy "boxes: admin update" on public.boxes for update using (public.is_admin());

drop policy "boxes: admin delete" on public.boxes;
create policy "boxes: admin delete" on public.boxes for delete using (public.is_admin());

-- products
drop policy "products: staff read all" on public.products;
create policy "products: staff read all" on public.products for select using (public.is_staff());

drop policy "products: staff insert" on public.products;
create policy "products: staff insert" on public.products for insert with check (public.is_staff());

drop policy "products: staff update" on public.products;
create policy "products: staff update" on public.products for update using (public.is_staff());

drop policy "products: admin delete" on public.products;
create policy "products: admin delete" on public.products for delete using (public.is_admin());

-- shipping_rates
drop policy "shipping_rates: admin insert" on public.shipping_rates;
create policy "shipping_rates: admin insert" on public.shipping_rates for insert with check (public.is_admin());

drop policy "shipping_rates: admin update" on public.shipping_rates;
create policy "shipping_rates: admin update" on public.shipping_rates for update using (public.is_admin());

drop policy "shipping_rates: admin delete" on public.shipping_rates;
create policy "shipping_rates: admin delete" on public.shipping_rates for delete using (public.is_admin());

-- shipments
drop policy "shipments: staff read all" on public.shipments;
create policy "shipments: staff read all" on public.shipments for select using (public.is_staff());

-- customs_declarations
drop policy "customs_declarations: staff read all" on public.customs_declarations;
create policy "customs_declarations: staff read all" on public.customs_declarations for select using (public.is_staff());

drop policy "customs_declarations: staff insert" on public.customs_declarations;
create policy "customs_declarations: staff insert" on public.customs_declarations for insert with check (public.is_staff());

drop policy "customs_declarations: staff update" on public.customs_declarations;
create policy "customs_declarations: staff update" on public.customs_declarations for update using (public.is_staff());

-- customs_form_thresholds
drop policy "customs_form_thresholds: staff read all" on public.customs_form_thresholds;
create policy "customs_form_thresholds: staff read all" on public.customs_form_thresholds for select using (public.is_staff());

drop policy "customs_form_thresholds: admin insert" on public.customs_form_thresholds;
create policy "customs_form_thresholds: admin insert" on public.customs_form_thresholds for insert with check (public.is_admin());

drop policy "customs_form_thresholds: admin update" on public.customs_form_thresholds;
create policy "customs_form_thresholds: admin update" on public.customs_form_thresholds for update using (public.is_admin());

drop policy "customs_form_thresholds: admin delete" on public.customs_form_thresholds;
create policy "customs_form_thresholds: admin delete" on public.customs_form_thresholds for delete using (public.is_admin());

-- print_jobs
drop policy "print_jobs: staff read all" on public.print_jobs;
create policy "print_jobs: staff read all" on public.print_jobs for select using (public.is_staff());

drop policy "print_jobs: staff insert" on public.print_jobs;
create policy "print_jobs: staff insert" on public.print_jobs for insert
  with check (created_by = auth.uid() and public.is_staff());

drop policy "print_jobs: staff update" on public.print_jobs;
create policy "print_jobs: staff update" on public.print_jobs for update using (public.is_staff());

-- prohibited_items
drop policy "prohibited_items: staff read all" on public.prohibited_items;
create policy "prohibited_items: staff read all" on public.prohibited_items for select using (public.is_staff());

drop policy "prohibited_items: admin insert" on public.prohibited_items;
create policy "prohibited_items: admin insert" on public.prohibited_items for insert
  with check (created_by = auth.uid() and public.is_admin());

drop policy "prohibited_items: admin update" on public.prohibited_items;
create policy "prohibited_items: admin update" on public.prohibited_items for update using (public.is_admin());

drop policy "prohibited_items: admin delete" on public.prohibited_items;
create policy "prohibited_items: admin delete" on public.prohibited_items for delete using (public.is_admin());
