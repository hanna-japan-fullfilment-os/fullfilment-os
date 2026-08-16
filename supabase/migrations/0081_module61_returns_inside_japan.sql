-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 61: Returns Inside Japan
--
-- Section 42: "Returning a product while it is still in Japan is
-- generally easier than sending it back internationally... Build a
-- return flow that shows: seller return deadline, seller acceptance
-- requirements, Japanese return shipping, Hanna handling fee,
-- expected refund, non-refundable costs, alternative: sell or dispose
-- of the item."
--
-- No real Japan-domestic shipping rate data exists anywhere in this
-- build (Module 9's shipping_rates are all Japan→Brazil international)
-- — estimated_jp_return_shipping_jpy is honestly staff-entered per
-- case, not a fabricated rate-table lookup. Same for the seller's
-- stated refund amount and handling fee: these are real, specific
-- facts a human confirms with the seller, not something to guess at.
--
-- claim_id is a nullable link to Module 28's existing RETURN_TO_SELLER
-- claim type — a return case can optionally become a formal claim
-- (e.g. if the seller refuses), reusing that system rather than
-- duplicating claim status/evidence tracking here.
-- =====================================================================

create type public.return_request_status as enum (
  'EVALUATING', 'RETURN_REQUESTED', 'RETURNED_TO_SELLER', 'REFUND_RECEIVED', 'ALTERNATIVE_CHOSEN', 'CANCELLED'
);

create table public.return_requests (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  claim_id uuid references public.claims (id),
  seller_return_deadline date,
  seller_acceptance_requirements text,
  estimated_jp_return_shipping_jpy numeric(10, 2),
  hanna_handling_fee_jpy numeric(10, 2),
  seller_refund_amount_jpy numeric(10, 2),
  non_refundable_notes text,
  alternative_chosen text,
  status public.return_request_status not null default 'EVALUATING',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.return_requests enable row level security;

create policy "return_requests: customer read own"
  on public.return_requests for select
  using ((select auth.uid()) = customer_id);

create policy "return_requests: customer create own"
  on public.return_requests for insert
  with check ((select auth.uid()) = customer_id);

create policy "return_requests: staff full access"
  on public.return_requests for all
  using (public.is_staff())
  with check (public.is_staff());
