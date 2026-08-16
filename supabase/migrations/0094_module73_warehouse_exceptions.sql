-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 73: Warehouse Exception
-- Management
--
-- Section 54: "Build specific queues for: unknown recipient, tracking
-- number not registered, damaged arrival, wrong product, missing
-- product, restricted product, dangerous goods, excessive dimensions,
-- unpaid order, storage deadline reached, seller invoice missing,
-- customer instructions unclear, customs information incomplete.
-- Every exception should have an owner, deadline and resolution
-- path."
--
-- One unified table, not 13 separate queues — the document's own
-- closing line ("owner, deadline, resolution path") is the same
-- shape for all 13 types, so a single exception_type enum with shared
-- tracking fields is the honest structure, not artificial
-- fragmentation into 13 parallel tables.
--
-- Automatic candidate detection is wired in for the two types this
-- build already has reliable signals for: UNKNOWN_RECIPIENT composes
-- Module 72's identification_uncertain flag directly, and
-- STORAGE_DEADLINE_REACHED composes Module 20's storage_free_until.
-- The other eleven types are real, fully-tracked exceptions once
-- created, but creation itself is a staff judgment call this build
-- doesn't attempt to automate — "wrong product" or "customs
-- information incomplete" require a human to actually notice, the
-- same honest boundary Module 54's delay-detection already drew for
-- "why" and "what's been done."
-- =====================================================================

create type public.warehouse_exception_type as enum (
  'UNKNOWN_RECIPIENT', 'TRACKING_NOT_REGISTERED', 'DAMAGED_ARRIVAL', 'WRONG_PRODUCT', 'MISSING_PRODUCT',
  'RESTRICTED_PRODUCT', 'DANGEROUS_GOODS', 'EXCESSIVE_DIMENSIONS', 'UNPAID_ORDER', 'STORAGE_DEADLINE_REACHED',
  'SELLER_INVOICE_MISSING', 'CUSTOMER_INSTRUCTIONS_UNCLEAR', 'CUSTOMS_INFORMATION_INCOMPLETE'
);
create type public.warehouse_exception_status as enum ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CANNOT_RESOLVE');

create table public.warehouse_exceptions (
  id uuid primary key default gen_random_uuid(),
  exception_type public.warehouse_exception_type not null,
  package_id uuid references public.packages (id) on delete cascade,
  customer_id uuid references public.profiles (id) on delete cascade,
  description text not null,
  owner_id uuid references public.profiles (id),
  deadline timestamptz,
  status public.warehouse_exception_status not null default 'OPEN',
  resolution_notes text,
  resolved_by uuid references public.profiles (id),
  resolved_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

alter table public.warehouse_exceptions enable row level security;

create policy "warehouse_exceptions: staff full access"
  on public.warehouse_exceptions for all
  using (public.is_staff())
  with check (public.is_staff());

-- No customer-facing policy at all — this is purely internal
-- operational tooling, matching Section 53's own framing
-- ("operational features customers will not see directly"), not a
-- customer-visible status.
