-- =====================================================================
-- Hanna Japan Fulfillment OS — Performance fix: foreign key columns
-- without a covering index, found via Supabase's performance advisor.
-- Cheap and safe to add now before real data volume makes them matter.
-- =====================================================================

create index if not exists consolidation_job_packages_package_id_idx on public.consolidation_job_packages (package_id);
create index if not exists consolidation_jobs_box_id_idx on public.consolidation_jobs (box_id);
create index if not exists consolidation_jobs_customer_id_idx on public.consolidation_jobs (customer_id);
create index if not exists customs_declarations_generated_by_idx on public.customs_declarations (generated_by);
create index if not exists packages_received_by_idx on public.packages (received_by);
create index if not exists print_jobs_created_by_idx on public.print_jobs (created_by);
create index if not exists print_jobs_shipment_id_idx on public.print_jobs (shipment_id);
create index if not exists prohibited_items_created_by_idx on public.prohibited_items (created_by);
create index if not exists receiving_events_staff_id_idx on public.receiving_events (staff_id);
create index if not exists shipments_box_id_idx on public.shipments (box_id);
create index if not exists shipments_customer_id_idx on public.shipments (customer_id);
