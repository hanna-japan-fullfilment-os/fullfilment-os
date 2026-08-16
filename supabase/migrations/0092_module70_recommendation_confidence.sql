-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 70: Recommendation Confidence
--
-- Section 51: "Every intelligent recommendation should show:
-- confidence score, evidence used, missing information, whether it
-- was automated or human-reviewed, date last verified... This is
-- especially important for product recognition, ingredient analysis
-- and customs classification."
--
-- A real, reusable, polymorphic table — not a one-off patch to a
-- single feature — matching the document's own universal framing.
-- Wired into Module 47 (image-based product identification) as proof,
-- since that's the document's own cited example verbatim. Ingredient
-- analysis (Module 48) and customs classification are named directly
-- as NOT wired in this pass, an honest gap rather than a silent one —
-- matching the same "wire into a few, document the rest" precedent
-- Modules 55/56/66 already set.
--
-- confidence_score is deliberately a mapped/derived value from the
-- model's own categorical HIGH/MEDIUM/LOW self-assessment, not an
-- independently AI-generated percentage. LLMs are not reliably
-- calibrated at producing a genuinely precise numeric confidence —
-- asking for one would fabricate false precision the model has no
-- real basis for, the opposite of this section's own point.
-- =====================================================================

create type public.recommendation_reference_type as enum ('PRODUCT_IDENTIFICATION', 'INGREDIENT_ANALYSIS', 'CUSTOMS_CLASSIFICATION');

create table public.recommendation_confidence (
  id uuid primary key default gen_random_uuid(),
  reference_type public.recommendation_reference_type not null,
  reference_id uuid not null,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  confidence_score integer not null check (confidence_score between 0 and 100),
  evidence_used text,
  missing_information text,
  is_automated boolean not null default true,
  human_reviewed_by uuid references public.profiles (id),
  human_reviewed_at timestamptz,
  last_verified_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.recommendation_confidence enable row level security;

create policy "recommendation_confidence: customer reads own"
  on public.recommendation_confidence for select
  using ((select auth.uid()) = customer_id);

-- The confidence assessment is an immediate byproduct of the AI call
-- the customer's own session triggers (matching Module 47's own
-- "customer INSERT+SELECT only" pattern on image_identification_requests)
-- — not a later staff review, so the customer's session is what
-- actually performs this write. No UPDATE policy for customers: once
-- written, the assessment is a system fact about what the AI actually
-- found, not something a customer should be able to edit after the
-- fact — only staff (a real human review, is_automated flipping to
-- false) can update it.
create policy "recommendation_confidence: customer creates own"
  on public.recommendation_confidence for insert
  with check ((select auth.uid()) = customer_id);

create policy "recommendation_confidence: staff full access"
  on public.recommendation_confidence for all
  using (public.is_staff())
  with check (public.is_staff());
