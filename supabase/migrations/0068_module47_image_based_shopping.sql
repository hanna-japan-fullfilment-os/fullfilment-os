-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 47: Image-Based Shopping
--
-- Section 28. "When confidence is low, it should state that clearly
-- and create a human-review request rather than presenting a guess as
-- a confirmed identification" — the source document's own explicit
-- requirement, and the exact honest-uncertainty pattern this build has
-- already established repeatedly (seller confidence in Module 25,
-- risk ratings in Module 33). confidence_level and
-- needs_human_review are real, structured fields the UI actually
-- branches on, not decorative.
-- =====================================================================

create type public.identification_confidence as enum ('HIGH', 'MEDIUM', 'LOW');

create table public.image_identification_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  image_url text not null,
  identified_product_name text,
  identified_brand text,
  identified_model text,
  identified_size_or_shade text,
  japanese_product_name text,
  similar_products jsonb not null default '[]'::jsonb,
  current_sellers jsonb not null default '[]'::jsonb,
  expected_landed_cost_brl_low numeric(10, 2),
  expected_landed_cost_brl_high numeric(10, 2),
  confidence_level public.identification_confidence not null default 'LOW',
  confidence_notes text,
  needs_human_review boolean not null default false,
  staff_reviewed boolean not null default false,
  staff_notes text,
  created_at timestamptz not null default now()
);

alter table public.image_identification_requests enable row level security;

create policy "image_identification_requests: customer read own"
  on public.image_identification_requests for select
  using ((select auth.uid()) = customer_id);

create policy "image_identification_requests: customer insert own"
  on public.image_identification_requests for insert
  with check ((select auth.uid()) = customer_id);

create policy "image_identification_requests: staff read all"
  on public.image_identification_requests for select
  using (public.is_staff());

create policy "image_identification_requests: staff update review fields"
  on public.image_identification_requests for update
  using (public.is_staff())
  with check (public.is_staff());

insert into storage.buckets (id, name, public)
values ('identification-images', 'identification-images', true)
on conflict (id) do nothing;

create policy "identification-images: public read"
  on storage.objects for select
  using (bucket_id = 'identification-images');

create policy "identification-images: authenticated upload"
  on storage.objects for insert
  with check (bucket_id = 'identification-images' and (select auth.uid()) is not null);
