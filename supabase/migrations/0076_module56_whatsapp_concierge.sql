-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 56: WhatsApp Concierge
--
-- Section 37: "The conversation should synchronize with the main
-- Hanna platform so that decisions made on WhatsApp are not lost."
-- That's this table's whole job — every inbound and outbound message
-- logged in one place, readable from both the WhatsApp thread and the
-- dashboard.
--
-- "Approve a purchase" and "Pay an outstanding balance" cannot
-- literally happen inside a WhatsApp text exchange — same technical
-- constraint established in Module 50 (no saved-payment/off-session-
-- charge infrastructure exists anywhere in this build). What this
-- module actually does for those two: reply with a real Stripe
-- Checkout link the customer completes themselves, the same real
-- payment flow used everywhere else, just surfaced through WhatsApp
-- rather than bypassed by it.
-- =====================================================================

create type public.whatsapp_message_direction as enum ('INBOUND', 'OUTBOUND');
create type public.whatsapp_message_type as enum ('TEXT', 'IMAGE', 'DOCUMENT', 'LOCATION', 'OTHER');

create table public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.profiles (id) on delete set null,
  phone_number text not null,
  direction public.whatsapp_message_direction not null,
  message_type public.whatsapp_message_type not null default 'TEXT',
  content text,
  media_url text,
  whatsapp_message_id text,
  needs_human_review boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.whatsapp_messages enable row level security;

create policy "whatsapp_messages: customer read own"
  on public.whatsapp_messages for select
  using ((select auth.uid()) = customer_id);

create policy "whatsapp_messages: staff full access"
  on public.whatsapp_messages for all
  using (public.is_staff())
  with check (public.is_staff());

-- No customer INSERT policy — every row is written either by the
-- webhook's service-role client (inbound messages, bypasses RLS same
-- as every other cron/webhook in this build) or by staff replying
-- from the dashboard.

create index whatsapp_messages_customer_id_idx on public.whatsapp_messages (customer_id);
create index whatsapp_messages_phone_number_idx on public.whatsapp_messages (phone_number);
