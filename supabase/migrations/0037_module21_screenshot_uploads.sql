-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 21 (continued): screenshot
-- upload for personal shopping requests.
--
-- Different RLS shape from package-photos (Module 4), which only staff
-- can upload to — this bucket is customer-facing: a customer uploads a
-- screenshot of the product they want *before* anything staff-side
-- exists yet. Any authenticated user can upload (not scoped to
-- "their own" at the storage layer, matching package-photos' existing
-- simplicity), since a screenshot on its own isn't sensitive and the
-- real access control is at the personal_shopping_requests row level.
-- =====================================================================

insert into storage.buckets (id, name, public)
values ('shopping-request-screenshots', 'shopping-request-screenshots', true)
on conflict (id) do nothing;

create policy "shopping-request-screenshots: public read"
  on storage.objects for select
  using (bucket_id = 'shopping-request-screenshots');

create policy "shopping-request-screenshots: authenticated upload"
  on storage.objects for insert
  with check (bucket_id = 'shopping-request-screenshots' and (select auth.uid()) is not null);
