-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 30 (continued): mark_shipment_paid
-- now also awards loyalty points automatically — 1 point per ¥100 paid,
-- an illustrative rate an admin can adjust by editing this function
-- directly (no separate rate-configuration table built this pass,
-- given how much else this session has already covered — a real
-- limitation worth naming, not hiding).
--
-- The award goes through the same loyalty_point_transactions ledger
-- everything else uses, not a direct balance update — so it shows up
-- in the customer's own transaction history automatically, and the
-- balance-sync trigger (migration 0047) handles keeping
-- profiles.loyalty_points_balance correct without this function
-- needing to touch that column directly.
-- =====================================================================

create or replace function public.mark_shipment_paid(p_shipment_id uuid, p_payment_reference text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer_id uuid := auth.uid();
  v_shipment public.shipments%rowtype;
  v_points integer;
begin
  select * into v_shipment from public.shipments where id = p_shipment_id;

  if v_shipment.id is null then
    raise exception 'Shipment not found';
  end if;

  if v_shipment.customer_id <> v_customer_id then
    raise exception 'Not authorized for this shipment';
  end if;

  if v_shipment.status <> 'PENDING_PAYMENT' then
    raise exception 'This shipment is not awaiting payment — it is %', v_shipment.status;
  end if;

  update public.shipments
  set status = 'PAID', payment_id = p_payment_reference
  where id = p_shipment_id;

  v_points := floor(v_shipment.price_jpy / 100.0);
  if v_points > 0 then
    insert into public.loyalty_point_transactions (customer_id, points, transaction_type, reference_shipment_id, notes)
    values (v_shipment.customer_id, v_points, 'EARNED', p_shipment_id, 'Earned on shipment payment');
  end if;
end;
$$;
