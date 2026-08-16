-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 51: Gift Concierge
--
-- Section 32. Genuinely distinct from the already-built "Module 32"
-- (Auction Assistant, Section 13, built early this session before
-- compaction) — module numbers and source-document section numbers
-- have diverged, worth stating plainly to avoid confusion in the
-- history.
--
-- Product finding composes Module 26/34's real AI concierge directly
-- (a well-crafted gift-context message, not a new system prompt
-- variant) rather than a parallel search implementation. Once a
-- product is chosen, it becomes an ordinary personal_shopping_request
-- through Module 21's real pipeline, tagged with which gift request it
-- belongs to — same reuse pattern as Module 49's routine_id and
-- Module 50's subscription tagging.
--
-- Direct delivery to a recipient's own address is captured as real
-- data staff read and act on manually, not deeply retrofitted into
-- the shipment/address system (which assumes delivery to the
-- customer's own registered address throughout) — same "captured but
-- not automated into the deep pipeline" boundary already used for
-- Module 46's auto-approval flag and Module 50's auto-replenish flag.
-- =====================================================================

create type public.gift_request_status as enum ('PLANNING', 'SOURCING', 'READY_TO_SEND', 'SENT', 'CANCELLED');

create table public.gift_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  recipient_name text not null,
  occasion text,
  budget_brl numeric(10, 2),
  interests text,
  target_delivery_date date,
  preferred_style text,
  recipient_delivery_address text,
  gift_wrapping boolean not null default false,
  personalized_card_text text,
  story_card_requested boolean not null default false,
  direct_delivery boolean not null default false,
  video_reveal_requested boolean not null default false,
  gift_receipt boolean not null default false,
  scheduled_shipment_date date,
  status public.gift_request_status not null default 'PLANNING',
  created_at timestamptz not null default now()
);

alter table public.gift_requests enable row level security;

create policy "gift_requests: customer full access to own"
  on public.gift_requests for all
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create policy "gift_requests: staff full access"
  on public.gift_requests for all
  using (public.is_staff())
  with check (public.is_staff());

alter table public.personal_shopping_requests
  add column gift_request_id uuid references public.gift_requests (id) on delete set null;
