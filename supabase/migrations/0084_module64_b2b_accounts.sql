-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 64: B2B Purchasing Accounts
--
-- Section 45 lists twelve possible B2B features. Building all twelve
-- in one pass would mean half-building most of them — instead this
-- module builds the genuinely foundational piece well: multiple team
-- members with real, functioning approval limits on purchase orders.
-- That's the one mechanic everything else in the section actually
-- depends on (a purchase order with no concept of who can approve
-- what isn't really a B2B feature, just an individual request with
-- extra fields). Explicitly NOT built this pass, stated honestly
-- rather than silently skipped: recurring orders, a dedicated
-- supplier-records system, commercial invoices, export documentation,
-- a dedicated downloadable-reports feature, and API-key management
-- beyond the general REST API every account already has access to.
-- Bulk consolidation needs no new work — Module 22's engine already
-- operates on any set of packages regardless of B2B status.
--
-- is_business_account_member follows the exact SECURITY DEFINER
-- pattern Module 44 needed a live bug to discover (self-referencing
-- RLS on a membership table recurses) — applied from the start here,
-- not rediscovered.
-- =====================================================================

create type public.business_type as enum (
  'RETAILER', 'BEAUTY_SALON', 'COLLECTIBLE_STORE', 'FASHION_BOUTIQUE', 'CONTENT_CREATOR',
  'RESTAURANT', 'SPECIALTY_IMPORTER', 'PROFESSIONAL_BUYER'
);
create type public.business_member_role as enum ('OWNER', 'APPROVER', 'MEMBER');
create type public.purchase_order_status as enum ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'FULFILLED');

create table public.business_accounts (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  business_type public.business_type not null,
  tax_id text,
  primary_contact_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.business_account_members (
  business_account_id uuid not null references public.business_accounts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.business_member_role not null default 'MEMBER',
  approval_limit_brl numeric(10, 2),
  added_at timestamptz not null default now(),
  primary key (business_account_id, user_id)
);

create function public.is_business_account_member(p_business_account_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.business_account_members
    where business_account_id = p_business_account_id and user_id = auth.uid()
  );
$$;

create function public.business_account_role(p_business_account_id uuid)
returns public.business_member_role
language sql
security definer
stable
set search_path = public
as $$
  select role from public.business_account_members
  where business_account_id = p_business_account_id and user_id = auth.uid();
$$;

alter table public.business_accounts enable row level security;

create policy "business_accounts: member read own"
  on public.business_accounts for select
  using (public.is_business_account_member(id));

create policy "business_accounts: owner update"
  on public.business_accounts for update
  using (public.business_account_role(id) = 'OWNER')
  with check (public.business_account_role(id) = 'OWNER');

create policy "business_accounts: staff full access"
  on public.business_accounts for all
  using (public.is_staff())
  with check (public.is_staff());

-- No customer-facing INSERT policy on business_accounts directly —
-- creating an account and adding its creator as the first OWNER are
-- two writes that need to happen together. A regular INSERT policy
-- can't do that atomically, and it can't solve the chicken-and-egg
-- problem of "owner manages membership" requiring an existing OWNER
-- on an account that doesn't have one yet. This function does both in
-- one transaction.
create function public.create_business_account(
  p_company_name text,
  p_business_type public.business_type,
  p_tax_id text
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_account_id uuid;
begin
  insert into public.business_accounts (company_name, business_type, tax_id, primary_contact_id)
  values (p_company_name, p_business_type, p_tax_id, auth.uid())
  returning id into v_account_id;

  insert into public.business_account_members (business_account_id, user_id, role)
  values (v_account_id, auth.uid(), 'OWNER');

  return v_account_id;
end;
$$;

alter table public.business_account_members enable row level security;

create policy "business_account_members: fellow members read"
  on public.business_account_members for select
  using (public.is_business_account_member(business_account_id));

create policy "business_account_members: owner manages membership"
  on public.business_account_members for all
  using (public.business_account_role(business_account_id) = 'OWNER')
  with check (public.business_account_role(business_account_id) = 'OWNER');

create policy "business_account_members: staff full access"
  on public.business_account_members for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  business_account_id uuid not null references public.business_accounts (id) on delete cascade,
  po_number text not null unique default ('PO-' || to_char(now(), 'YYYYMMDD') || '-' || substr(gen_random_uuid()::text, 1, 8)),
  created_by uuid not null references public.profiles (id),
  status public.purchase_order_status not null default 'DRAFT',
  total_estimated_brl numeric(10, 2) not null default 0,
  cost_center text,
  notes text,
  approved_by uuid references public.profiles (id),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.purchase_orders enable row level security;

create policy "purchase_orders: member reads own account's orders"
  on public.purchase_orders for select
  using (public.is_business_account_member(business_account_id));

create policy "purchase_orders: member creates/edits own drafts"
  on public.purchase_orders for insert
  with check (public.is_business_account_member(business_account_id) and created_by = auth.uid());

create policy "purchase_orders: creator edits own draft"
  on public.purchase_orders for update
  using (created_by = auth.uid() and status = 'DRAFT')
  with check (created_by = auth.uid() and status = 'DRAFT');

create policy "purchase_orders: staff full access"
  on public.purchase_orders for all
  using (public.is_staff())
  with check (public.is_staff());

create table public.purchase_order_line_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  description text not null,
  quantity integer not null default 1,
  estimated_unit_price_brl numeric(10, 2) not null
);

alter table public.purchase_order_line_items enable row level security;

create policy "purchase_order_line_items: member reads via parent order"
  on public.purchase_order_line_items for select
  using (
    exists (
      select 1 from public.purchase_orders po
      where po.id = purchase_order_id and public.is_business_account_member(po.business_account_id)
    )
  );

create policy "purchase_order_line_items: creator manages own draft's items"
  on public.purchase_order_line_items for all
  using (
    exists (
      select 1 from public.purchase_orders po
      where po.id = purchase_order_id and po.created_by = auth.uid() and po.status = 'DRAFT'
    )
  )
  with check (
    exists (
      select 1 from public.purchase_orders po
      where po.id = purchase_order_id and po.created_by = auth.uid() and po.status = 'DRAFT'
    )
  );

create policy "purchase_order_line_items: staff full access"
  on public.purchase_order_line_items for all
  using (public.is_staff())
  with check (public.is_staff());

-- Real approval-limit business rule: a MEMBER/APPROVER whose PO total
-- fits within their own approval_limit_brl gets auto-approved; an
-- OWNER's orders always auto-approve; anything else escalates to
-- PENDING_APPROVAL for a human OWNER/APPROVER to decide.
create function public.submit_purchase_order(p_po_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_business_account_id uuid;
  v_created_by uuid;
  v_total numeric(10, 2);
  v_role public.business_member_role;
  v_limit numeric(10, 2);
begin
  select business_account_id, created_by, total_estimated_brl
  into v_business_account_id, v_created_by, v_total
  from public.purchase_orders where id = p_po_id;

  if v_business_account_id is null then
    raise exception 'Purchase order not found';
  end if;

  select role, approval_limit_brl into v_role, v_limit
  from public.business_account_members
  where business_account_id = v_business_account_id and user_id = v_created_by;

  if v_role = 'OWNER' or (v_limit is not null and v_total <= v_limit) then
    update public.purchase_orders
    set status = 'APPROVED', approved_by = v_created_by, approved_at = now()
    where id = p_po_id;
  else
    update public.purchase_orders
    set status = 'PENDING_APPROVAL'
    where id = p_po_id;
  end if;
end;
$$;

create function public.approve_purchase_order(p_po_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_business_account_id uuid;
  v_role public.business_member_role;
begin
  select business_account_id into v_business_account_id
  from public.purchase_orders where id = p_po_id;

  if v_business_account_id is null then
    raise exception 'Purchase order not found';
  end if;

  select role into v_role
  from public.business_account_members
  where business_account_id = v_business_account_id and user_id = auth.uid();

  if v_role is null or v_role = 'MEMBER' then
    raise exception 'Only an owner or approver can approve this purchase order';
  end if;

  update public.purchase_orders
  set status = 'APPROVED', approved_by = auth.uid(), approved_at = now()
  where id = p_po_id and status = 'PENDING_APPROVAL';
end;
$$;
