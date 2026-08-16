-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 43 (continued): cashback,
-- Section 24's own suggested wallet credit type, auto-credited on the
-- exact same real payment events Module 42's financial ledger already
-- hooks — quotation approval and shipment payment. Same composition
-- principle throughout this session: reuse a proven trigger point
-- rather than adding a new one for every new feature.
--
-- 2% is an illustrative starting rate Hanna sets itself — an
-- operational parameter, not an externally-verified fact (same
-- distinction Module 38 drew for its packaging-policy padding
-- weights), tunable by editing this function, not something a
-- customer or the outside world could be wrong about.
-- =====================================================================

create or replace function public.log_quotation_cashback()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid;
  v_cashback_brl numeric(10, 2);
begin
  if new.approved_at is null or old.approved_at is not null then
    return new;
  end if;

  select customer_id into v_customer_id
  from public.personal_shopping_requests where id = new.request_id;

  v_cashback_brl := round(new.estimated_total_brl * 0.02, 2);
  if v_cashback_brl <= 0 then
    return new;
  end if;

  insert into public.wallet_transactions (customer_id, transaction_type, amount_brl, reference_type, reference_id, notes)
  values (v_customer_id, 'CASHBACK', v_cashback_brl, 'QUOTATION', new.id, '2% cashback on quotation payment');

  return new;
end;
$$;

create trigger quotations_log_cashback
  after update on public.quotations
  for each row execute procedure public.log_quotation_cashback();

create or replace function public.log_shipment_cashback()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_cashback_brl numeric(10, 2);
begin
  if new.status <> 'PAID' or old.status = 'PAID' then
    return new;
  end if;

  -- Shipments are priced in JPY; cashback is a BRL wallet credit, so
  -- this uses the same fallback exchange rate Module 23's calculator
  -- falls back to when no live rate is configured — an approximation,
  -- not a promise of the exact rate that will apply when the credit
  -- is actually spent.
  v_cashback_brl := round(new.price_jpy * 0.034 * 0.02, 2);
  if v_cashback_brl <= 0 then
    return new;
  end if;

  insert into public.wallet_transactions (customer_id, transaction_type, amount_brl, reference_type, reference_id, notes)
  values (new.customer_id, 'CASHBACK', v_cashback_brl, 'SHIPMENT', new.id, '2% cashback on shipment payment (approximate BRL conversion)');

  return new;
end;
$$;

create trigger shipments_log_cashback
  after update on public.shipments
  for each row execute procedure public.log_shipment_cashback();
