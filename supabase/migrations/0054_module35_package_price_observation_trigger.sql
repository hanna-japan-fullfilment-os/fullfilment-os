-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 35 (continued): auto-logs a
-- price observation whenever a package's declared_value_jpy is set or
-- changes, closing the last unwired observation source
-- (PACKAGE_DECLARED_VALUE was defined in the enum but nothing wrote
-- it). Only fires when product_id is linked — an unlinked package's
-- free-text description isn't reliable enough to build price history
-- against, same reasoning getPriceHistory already uses for preferring
-- product_id matches.
-- =====================================================================

create or replace function public.log_package_price_observation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_product_name text;
begin
  if new.product_id is null or new.declared_value_jpy is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.declared_value_jpy is not distinct from new.declared_value_jpy then
    return new;
  end if;

  select name into v_product_name from public.products where id = new.product_id;
  if v_product_name is null then
    return new;
  end if;

  insert into public.price_observations (product_id, product_name, source, price_jpy)
  values (new.product_id, v_product_name, 'PACKAGE_DECLARED_VALUE', round(new.declared_value_jpy));

  return new;
end;
$$;

create trigger packages_log_price_observation
  after insert or update on public.packages
  for each row execute procedure public.log_package_price_observation();
