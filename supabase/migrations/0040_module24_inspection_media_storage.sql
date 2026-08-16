-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 24 (continued): storage for
-- inspection media (Detailed tier's label/serial photos, Premium
-- Video's video). Staff-only upload, same pattern as package-photos
-- (Module 4) — this is staff documenting what they observed, not
-- customer-submitted content like the shopping-request screenshots
-- bucket (Module 21).
-- =====================================================================

insert into storage.buckets (id, name, public)
values ('inspection-media', 'inspection-media', true)
on conflict (id) do nothing;

create policy "inspection-media: public read"
  on storage.objects for select
  using (bucket_id = 'inspection-media');

create policy "inspection-media: staff upload"
  on storage.objects for insert
  with check (bucket_id = 'inspection-media' and public.is_staff());
