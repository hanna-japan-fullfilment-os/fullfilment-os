-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 10: Shipping Rate Calculator
--
-- Carriers publish fixed price tiers by destination and weight band —
-- this is a lookup table, not a formula. Read access is open to any
-- signed-in user (not just staff), since Module 11's customer checkout
-- needs to show these prices directly to the customer choosing a
-- carrier. Only ADMIN manages the table itself.
-- =====================================================================

create type public.shipping_carrier as enum (
  'JAPAN_POST_EMS',
  'JAPAN_POST_SURFACE',
  'DHL',
  'FEDEX'
);

create table public.shipping_rates (
  id uuid primary key default gen_random_uuid(),
  carrier public.shipping_carrier not null,
  destination_country text not null,
  weight_min_g integer not null check (weight_min_g >= 0),
  weight_max_g integer not null check (weight_max_g > weight_min_g),
  price_jpy integer not null check (price_jpy >= 0),
  estimated_days_min integer not null check (estimated_days_min > 0),
  estimated_days_max integer not null check (estimated_days_max >= estimated_days_min),
  created_at timestamptz not null default now()
);

alter table public.shipping_rates enable row level security;

create policy "shipping_rates: any signed-in user can read"
  on public.shipping_rates for select
  using (auth.uid() is not null);

create policy "shipping_rates: admin insert"
  on public.shipping_rates for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "shipping_rates: admin update"
  on public.shipping_rates for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "shipping_rates: admin delete"
  on public.shipping_rates for delete
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create index shipping_rates_lookup_idx on public.shipping_rates (destination_country, weight_min_g, weight_max_g);

-- A handful of illustrative example tiers so the table isn't empty on
-- first run. Real rates need to come from each carrier's actual
-- published rate sheet — these numbers are placeholders, not quotes.
insert into public.shipping_rates
  (carrier, destination_country, weight_min_g, weight_max_g, price_jpy, estimated_days_min, estimated_days_max)
values
  ('JAPAN_POST_EMS', 'Brazil', 0, 500, 3200, 5, 8),
  ('JAPAN_POST_EMS', 'Brazil', 501, 1000, 4600, 5, 8),
  ('JAPAN_POST_EMS', 'Brazil', 1001, 2000, 6200, 5, 8),
  ('JAPAN_POST_SURFACE', 'Brazil', 0, 1000, 1800, 60, 90),
  ('JAPAN_POST_SURFACE', 'Brazil', 1001, 2000, 3000, 60, 90),
  ('DHL', 'Brazil', 0, 1000, 6800, 3, 5),
  ('DHL', 'Brazil', 1001, 2000, 9500, 3, 5);
