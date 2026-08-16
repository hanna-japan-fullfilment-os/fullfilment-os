-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 42: Transparent Financial Ledger
--
-- Section 23: "customers should never see an unexplained additional
-- fee." Built as triggers on existing tables (shipments, quotations,
-- package_inspections, claims) rather than re-editing the existing
-- SECURITY DEFINER payment functions (mark_shipment_paid,
-- mark_quotation_approved) a second time — same safe composition
-- pattern already used for receiving_events/claim_events/
-- price_observations/loyalty_point_transactions, and specifically
-- avoids repeating the CREATE OR REPLACE FUNCTION overload risk
-- Module 41 just found the hard way.
--
-- Honesty boundary, matching the pattern already established for
-- storage-fee billing (noted as a real gap since early in this build)
-- and exchange-rate history (Module 36): this ledger auto-logs every
-- payment event that already has a real trigger point in this
-- codebase — quotation payment, shipment payment, inspection fees,
-- claim refunds. It does NOT invent entries for fee types that have
-- no automated billing anywhere in this build (storage fee beyond the
-- free period, a separate packaging fee, insurance, marketplace fee)
-- — those stay genuinely absent from the ledger rather than being
-- faked with a zero or placeholder row, and are called out explicitly
-- in the README.
-- =====================================================================

create type public.ledger_entry_type as enum (
  'DEPOSIT', 'PRODUCT_PAYMENT', 'JAPANESE_SALES_TAX', 'DOMESTIC_SHIPPING', 'MARKETPLACE_FEE',
  'HANNA_SHOPPING_FEE', 'PROTECTION_PREMIUM', 'INSPECTION_FEE', 'STORAGE_FEE', 'PACKAGING_FEE',
  'INTERNATIONAL_SHIPPING', 'INSURANCE', 'REFUND', 'CREDIT', 'CURRENCY_CONVERSION'
);
create type public.ledger_reference_type as enum ('SHOPPING_REQUEST', 'QUOTATION', 'PACKAGE', 'SHIPMENT', 'CLAIM');
create type public.ledger_currency as enum ('JPY', 'BRL');

create table public.financial_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  entry_type public.ledger_entry_type not null,
  reference_type public.ledger_reference_type not null,
  reference_id uuid not null,
  -- Positive = a charge to the customer, negative = a credit/refund.
  amount numeric(12, 2) not null,
  currency public.ledger_currency not null,
  description text not null,
  created_at timestamptz not null default now()
);

alter table public.financial_ledger_entries enable row level security;

create policy "financial_ledger_entries: customer read own"
  on public.financial_ledger_entries for select
  using ((select auth.uid()) = customer_id);

create policy "financial_ledger_entries: staff read all"
  on public.financial_ledger_entries for select
  using (public.is_staff());

-- No customer or staff INSERT policy — every row is trigger-generated
-- from a real payment event, same "system fact, not user-editable"
-- reasoning as receiving_events. The trigger functions below are
-- SECURITY DEFINER, so they insert regardless.

-- Quotation payment — one real Stripe charge (estimated_total_brl,
-- BRL), with the JPY cost breakdown Hanna itself sees folded into the
-- description for transparency, since the customer was charged once
-- in BRL, not separately in JPY per line item.
create or replace function public.log_quotation_payment_ledger_entry()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid;
  v_description text;
begin
  if new.approved_at is null or old.approved_at is not null then
    return new;
  end if;

  select customer_id into v_customer_id
  from public.personal_shopping_requests where id = new.request_id;

  v_description := format(
    'Quotation payment — product ¥%s, domestic shipping ¥%s, Hanna service fee ¥%s%s (exchange rate used: ¥1 = R$%s)',
    new.product_price_jpy, new.domestic_shipping_jpy, new.service_fee_jpy,
    case when new.protection_premium_jpy is not null then format(', protection premium ¥%s', new.protection_premium_jpy) else '' end,
    new.exchange_rate_used
  );

  insert into public.financial_ledger_entries (customer_id, entry_type, reference_type, reference_id, amount, currency, description)
  values (v_customer_id, 'PRODUCT_PAYMENT', 'QUOTATION', new.id, new.estimated_total_brl, 'BRL', v_description);

  return new;
end;
$$;

create trigger quotations_log_payment_ledger_entry
  after update on public.quotations
  for each row execute procedure public.log_quotation_payment_ledger_entry();

-- Shipment payment.
create or replace function public.log_shipment_payment_ledger_entry()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.status <> 'PAID' or old.status = 'PAID' then
    return new;
  end if;

  insert into public.financial_ledger_entries (customer_id, entry_type, reference_type, reference_id, amount, currency, description)
  values (new.customer_id, 'INTERNATIONAL_SHIPPING', 'SHIPMENT', new.id, new.price_jpy, 'JPY',
          format('International shipping — %s (%s)', new.carrier, new.service_level));

  return new;
end;
$$;

create trigger shipments_log_payment_ledger_entry
  after update on public.shipments
  for each row execute procedure public.log_shipment_payment_ledger_entry();

-- Inspection fee, only when one was actually charged.
create or replace function public.log_inspection_fee_ledger_entry()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid;
begin
  if new.fee_jpy is null or new.fee_jpy <= 0 then
    return new;
  end if;

  select customer_id into v_customer_id from public.packages where id = new.package_id;

  insert into public.financial_ledger_entries (customer_id, entry_type, reference_type, reference_id, amount, currency, description)
  values (v_customer_id, 'INSPECTION_FEE', 'PACKAGE', new.package_id, new.fee_jpy, 'JPY',
          format('%s inspection', new.tier));

  return new;
end;
$$;

create trigger package_inspections_log_fee_ledger_entry
  after insert on public.package_inspections
  for each row execute procedure public.log_inspection_fee_ledger_entry();

-- Claim refund — a credit, so logged as a negative amount.
create or replace function public.log_claim_refund_ledger_entry()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.refund_status <> 'PAID' or old.refund_status = 'PAID' or new.refund_amount_jpy is null then
    return new;
  end if;

  insert into public.financial_ledger_entries (customer_id, entry_type, reference_type, reference_id, amount, currency, description)
  values (new.customer_id, 'REFUND', 'CLAIM', new.id, -new.refund_amount_jpy, 'JPY',
          coalesce(new.resolution_notes, format('Refund for %s claim', new.claim_type)));

  return new;
end;
$$;

create trigger claims_log_refund_ledger_entry
  after update on public.claims
  for each row execute procedure public.log_claim_refund_ledger_entry();
