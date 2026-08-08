-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 7: Box Database & Inventory
--
-- A plain admin-managed catalog. No workflow logic yet — Module 9's
-- packing algorithm is what actually reads this table to pick a box for
-- a consolidation job. Kept deliberately simple: standard RLS policies
-- are enough here, no SECURITY DEFINER functions needed like Module 6.
-- =====================================================================

create table public.boxes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  length_cm numeric not null check (length_cm > 0),
  width_cm numeric not null check (width_cm > 0),
  height_cm numeric not null check (height_cm > 0),
  max_weight_kg numeric not null check (max_weight_kg > 0),
  cost_jpy integer not null check (cost_jpy >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.boxes enable row level security;

-- Staff need to read the catalog (packing, Module 9) but only admins
-- manage it — box sizes and pricing are a business decision, not an
-- operational one.
create policy "boxes: staff read all"
  on public.boxes for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('WAREHOUSE', 'ADMIN')
    )
  );

create policy "boxes: admin insert"
  on public.boxes for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "boxes: admin update"
  on public.boxes for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

create policy "boxes: admin delete"
  on public.boxes for delete
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ADMIN'
    )
  );

-- Seed a few standard sizes so the catalog isn't empty on first run —
-- easy to edit or delete from /admin/boxes afterward.
insert into public.boxes (name, length_cm, width_cm, height_cm, max_weight_kg, cost_jpy) values
  ('Small', 30, 20, 10, 2, 300),
  ('Medium', 40, 30, 20, 5, 500),
  ('Large', 50, 40, 30, 10, 800);
