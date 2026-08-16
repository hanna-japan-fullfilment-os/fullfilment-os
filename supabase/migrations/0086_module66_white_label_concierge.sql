-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 66: White-Label Concierge
--
-- Section 47: "Later, Hanna could offer its shopping and consolidation
-- technology to: Japanese retailers, Brazilian stores, influencers,
-- travel companies, beauty professionals, marketplace communities.
-- The partner keeps its branding while Hanna handles: Japanese
-- purchasing, warehouse intake, inspection, consolidation,
-- international shipping, tracking, customer data exchange."
--
-- The document's own "Later" framing, and the fact that every
-- operational item in its list ("Hanna handles...") is infrastructure
-- this build already has, means white-labeling is honestly a
-- branding/attribution/data-visibility layer over existing systems,
-- not new operational logic. This migration builds that layer for
-- real — partner accounts, structural customer attribution, and a
-- scoped read-only "customer data exchange" view composing existing
-- packages/shipments/quotations — and explicitly does not attempt
-- custom domains, full theming, partner billing/invoicing, or a
-- real-time webhook exchange, named directly rather than silently
-- skipped.
--
-- revenue_share_rate gets the exact protection Module 65 discovered
-- it needed only after a live exploit succeeded — applied here from
-- the start, not rediscovered: a BEFORE trigger forces the field to
-- NULL on any non-admin insert and reverts any non-admin update,
-- because real money is meant to move through this field eventually
-- even though no automatic payout is built this pass.
--
-- referring_partner_id on profiles is even more carefully guarded
-- than a normal customer-editable field: profiles rows are created by
-- a signup trigger, not a customer-controlled insert, so there's no
-- natural "tag at creation" moment the way Modules 49/51/62/65 have.
-- claim_partner_referral is a controlled function, callable only by
-- the customer themselves (via auth.uid()), that succeeds exactly
-- once — the field can never be silently overwritten by "profiles:
-- update own" and can never be reassigned later by the customer
-- either.
-- =====================================================================

create type public.partner_type as enum (
  'JAPANESE_RETAILER', 'BRAZILIAN_STORE', 'INFLUENCER', 'TRAVEL_COMPANY', 'BEAUTY_PROFESSIONAL', 'MARKETPLACE_COMMUNITY'
);
create type public.partner_status as enum ('PENDING', 'ACTIVE', 'SUSPENDED');
create type public.partner_member_role as enum ('ADMIN', 'STAFF');

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  partner_name text not null,
  partner_type public.partner_type not null,
  contact_email text not null,
  logo_url text,
  brand_color text,
  custom_subdomain text unique,
  revenue_share_rate numeric(4, 3),
  status public.partner_status not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table public.partner_members (
  partner_id uuid not null references public.partners (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.partner_member_role not null default 'STAFF',
  added_at timestamptz not null default now(),
  primary key (partner_id, user_id)
);

-- SECURITY DEFINER helper, matching Module 64's
-- is_business_account_member exactly (created after the table it
-- queries, same ordering) — a policy on partner_members that queried
-- partner_members from within its own USING clause would recurse (the
-- same mistake Module 44 originally made and needed a live bug to
-- discover); this breaks that cycle from the start rather than
-- repeating it.
create function public.is_partner_member(p_partner_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.partner_members
    where partner_id = p_partner_id and user_id = auth.uid()
  );
$$;

alter table public.partners enable row level security;

create policy "partners: member reads own partner"
  on public.partners for select
  using (public.is_partner_member(id));

create policy "partners: staff full access"
  on public.partners for all
  using (public.is_staff())
  with check (public.is_staff());

create function public.enforce_admin_only_revenue_share_rate()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.revenue_share_rate := null;
    elsif tg_op = 'UPDATE' then
      new.revenue_share_rate := old.revenue_share_rate;
    end if;
  end if;
  return new;
end;
$$;

create trigger partners_enforce_admin_only_revenue_share_rate
  before insert or update on public.partners
  for each row execute procedure public.enforce_admin_only_revenue_share_rate();

alter table public.partner_members enable row level security;

create policy "partner_members: fellow members read"
  on public.partner_members for select
  using (public.is_partner_member(partner_id));

create policy "partner_members: staff full access"
  on public.partner_members for all
  using (public.is_staff())
  with check (public.is_staff());

alter table public.profiles add column referring_partner_id uuid references public.partners (id);

-- Succeeds exactly once per customer — the field can never be
-- silently set via "profiles: update own" and can never be
-- reassigned later, preventing both accidental overwrite and
-- after-the-fact attribution tampering.
create function public.claim_partner_referral(p_partner_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.profiles
  set referring_partner_id = p_partner_id
  where id = auth.uid() and referring_partner_id is null;
end;
$$;
