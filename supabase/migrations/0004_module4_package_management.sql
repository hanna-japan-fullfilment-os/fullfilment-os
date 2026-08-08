-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 4: Package Database
-- (staff-side write access + photo storage)
--
-- The `packages` table itself was already created in Module 3, matching
-- this module's original spec exactly (status enum, dimensions, weight,
-- photo_url). This migration adds what was still missing: a way for
-- staff to create a package directly (not every arrival was
-- pre-registered by the customer), an audit trail of who received it,
-- and a storage bucket for photos.
-- =====================================================================

-- Staff can register a package for ANY customer, in any status — this is
-- the common real-world case where a package physically arrives before
-- the customer ever added a tracking number.
create policy "packages: staff insert any"
  on public.packages for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

-- Track which staff member logged the package, for accountability.
alter table public.packages
  add column received_by uuid references public.profiles (id);

-- ---------------------------------------------------------------------
-- Storage: package photos
-- Public bucket (photos are just product images, not sensitive) but
-- only staff can upload/replace/delete. Customers view via the
-- authenticated app, not the raw bucket, so a public bucket is fine here
-- and keeps read access simple.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('package-photos', 'package-photos', true)
on conflict (id) do nothing;

create policy "package-photos: public read"
  on storage.objects for select
  using (bucket_id = 'package-photos');

create policy "package-photos: staff upload"
  on storage.objects for insert
  with check (
    bucket_id = 'package-photos'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "package-photos: staff update"
  on storage.objects for update
  using (
    bucket_id = 'package-photos'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "package-photos: staff delete"
  on storage.objects for delete
  using (
    bucket_id = 'package-photos'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );
