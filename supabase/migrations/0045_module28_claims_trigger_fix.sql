-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 28 (bugfix): the original
-- trigger was a single BEFORE INSERT OR UPDATE function that tried to
-- insert into claim_events referencing NEW.id on the INSERT path.
-- BEFORE INSERT fires before the row is actually committed to
-- `claims`, so the claim_events foreign key to claims(id) fails — the
-- referenced row doesn't exist yet. Caught immediately by testing a
-- real insert, not by review.
--
-- Fixed by splitting into two triggers: a BEFORE UPDATE trigger that
-- only touches NEW's own columns (updated_at, resolved_at — safe,
-- doesn't reference any other table), and an AFTER INSERT/UPDATE
-- trigger that does the claim_events logging, which is only safe once
-- the row genuinely exists (true for AFTER on both INSERT and UPDATE).
-- =====================================================================

drop trigger if exists claims_log_lifecycle on public.claims;
drop function if exists public.log_claim_status_change();

create or replace function public.set_claim_timestamps()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();

  if tg_op = 'UPDATE' and new.status is distinct from old.status
     and new.status in ('RESOLVED', 'REJECTED', 'CLOSED') and new.resolved_at is null then
    new.resolved_at := now();
  end if;

  return new;
end;
$$;

create trigger claims_set_timestamps
  before insert or update on public.claims
  for each row execute procedure public.set_claim_timestamps();

create or replace function public.log_claim_event()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.claim_events (claim_id, actor_id, action, notes)
    values (new.id, new.customer_id, 'CLAIM_OPENED', new.description);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.claim_events (claim_id, actor_id, action, notes)
    values (new.id, auth.uid(), 'STATUS_CHANGED', format('%s -> %s', old.status, new.status));
  end if;

  return new;
end;
$$;

create trigger claims_log_event
  after insert or update on public.claims
  for each row execute procedure public.log_claim_event();
