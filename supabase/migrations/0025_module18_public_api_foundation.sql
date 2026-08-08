-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 18: Public API Foundation
--
-- Two auth mechanisms for the new /api/v1/ surface:
--   1. Bearer JWT (the user's real Supabase access token) — for
--      first-party clients acting as a logged-in user (web, iOS,
--      Android, warehouse tools). RLS keeps working exactly as it does
--      today, since the JWT carries the same auth.uid().
--   2. API keys — for partner/marketplace integrations, which have no
--      Supabase user session at all. Only the hash is ever stored;
--      the real key is shown exactly once, at creation.
-- =====================================================================

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  key_hash text not null unique,
  key_prefix text not null, -- first 12 chars, shown in the UI for identification — never enough to reconstruct the real key
  scopes text[] not null default array['packages:read', 'packages:write'],
  created_by uuid references public.profiles (id),
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.api_keys enable row level security;

-- Admin-only, both read and write — issuing a partner a key that can
-- create packages/customers on your behalf is a business decision, not
-- an operational one, same posture as prohibited_items and boxes.
create policy "api_keys: admin all"
  on public.api_keys for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Lightweight request log — not full observability, just enough to see
-- which key did what, when, useful for debugging a partner integration
-- and for revoking a compromised key with confidence about what it
-- touched.
-- ---------------------------------------------------------------------
create table public.api_request_logs (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid references public.api_keys (id),
  user_id uuid references public.profiles (id),
  method text not null,
  path text not null,
  status_code integer not null,
  created_at timestamptz not null default now()
);

alter table public.api_request_logs enable row level security;

create policy "api_request_logs: admin read"
  on public.api_request_logs for select
  using (public.is_admin());

create index api_request_logs_api_key_id_idx on public.api_request_logs (api_key_id);
create index api_request_logs_created_at_idx on public.api_request_logs (created_at desc);
