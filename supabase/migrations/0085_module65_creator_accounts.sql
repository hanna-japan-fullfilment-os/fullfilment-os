-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 65: Creator and Influencer
-- Accounts
--
-- Section 46: "Creators could build public collections... Followers
-- purchase through Hanna, and the creator receives a commission or
-- account credit."
--
-- Module 29's collections table already exists but is entirely
-- staff/admin-curated (CURATED/TRENDING_MANUAL/NEW_RELEASE/
-- LIMITED_EDITION, write policy is_admin() only, no owner concept).
-- This extends it with a nullable creator_id rather than building a
-- parallel table — a NULL creator_id keeps existing staff-curated
-- collections working exactly as before; a set creator_id is a real
-- customer's own public collection. collection_items is reused
-- as-is; its existing "public read via published collection" policy
-- already covers creator collections for free since it only checks
-- is_published, not who owns the collection.
--
-- Attribution reuses the exact tagging pattern already established
-- for Modules 49/51/62 (routine_id, gift_request_id,
-- disposition_request_id): a personal_shopping_request created from
-- a collection item carries referring_collection_id. Commission
-- crediting reuses Module 42's exact trigger shape (same guard:
-- only fires on the null→non-null approved_at transition) and Module
-- 43's real wallet system (REFERRAL_REWARD, an enum value that
-- already existed unused until now) — not a new payout mechanism.
--
-- creator_commission_rate is nullable and staff-set per collection,
-- not a global default — crediting real money to a creator is a
-- deliberate business decision, not something that should silently
-- apply at some arbitrary rate the moment a creator_id is set.
-- =====================================================================

alter table public.collections
  add column creator_id uuid references public.profiles (id),
  add column creator_commission_rate numeric(4, 3);

create policy "collections: creator manages own"
  on public.collections for all
  using (creator_id = (select auth.uid()))
  with check (creator_id = (select auth.uid()));

-- RLS's WITH CHECK alone can't compare old-vs-new values on an
-- UPDATE, so a creator's own "for all" access above would otherwise
-- let them set their own commission_rate directly — real money moves
-- through this field via the trigger below, so it can't be
-- self-service. A live test proved this: a creator's first attempt
-- set their own rate to 0.900 (90%) and it was accepted before this
-- trigger existed. Forces the field to NULL on a creator's INSERT and
-- back to its prior value on any UPDATE they make. Uses is_admin(),
-- not the broader is_staff() — matching the existing "collections:
-- admin write" boundary Module 29 already established (a WAREHOUSE
-- staffer curating collections was never the model here; only a full
-- admin should set a real commission rate either).
create function public.enforce_staff_only_commission_rate()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.creator_commission_rate := null;
    elsif tg_op = 'UPDATE' then
      new.creator_commission_rate := old.creator_commission_rate;
    end if;
  end if;
  return new;
end;
$$;

create trigger collections_enforce_staff_only_commission_rate
  before insert or update on public.collections
  for each row execute procedure public.enforce_staff_only_commission_rate();

create policy "collection_items: creator manages own collection's items"
  on public.collection_items for all
  using (
    exists (
      select 1 from public.collections c
      where c.id = collection_id and c.creator_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.collections c
      where c.id = collection_id and c.creator_id = (select auth.uid())
    )
  );

alter table public.personal_shopping_requests
  add column referring_collection_id uuid references public.collections (id) on delete set null;

create function public.credit_creator_commission_on_quotation_approval()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_collection_id uuid;
  v_creator_id uuid;
  v_commission_rate numeric(4, 3);
  v_commission_amount numeric(10, 2);
begin
  if new.approved_at is null or old.approved_at is not null then
    return new;
  end if;

  select referring_collection_id into v_collection_id
  from public.personal_shopping_requests where id = new.request_id;

  if v_collection_id is null then
    return new;
  end if;

  select creator_id, creator_commission_rate into v_creator_id, v_commission_rate
  from public.collections where id = v_collection_id;

  if v_creator_id is null or v_commission_rate is null or v_commission_rate <= 0 then
    return new;
  end if;

  v_commission_amount := round(new.estimated_total_brl * v_commission_rate, 2);

  insert into public.wallet_transactions (customer_id, transaction_type, amount_brl, reference_type, reference_id, notes)
  values (
    v_creator_id, 'REFERRAL_REWARD', v_commission_amount, 'QUOTATION', new.id,
    format('Commission for a purchase referred through your collection (%s%% of R$%s)', v_commission_rate * 100, new.estimated_total_brl)
  );

  return new;
end;
$$;

create trigger quotations_credit_creator_commission
  after update on public.quotations
  for each row execute procedure public.credit_creator_commission_on_quotation_approval();
