-- Limits, because anonymous sign-in means anyone can create users.
--
-- With no email and no payment step, the cost of minting an account is one HTTP
-- request. That is the right trade for a tool nobody should have to sign up to
-- use, and it means every limit has to be enforced in the database rather than
-- assumed from the client — the client is the thing an attacker replaces.
--
-- 0001 already caps a single row at 256 KB. These add the two limits that cap
-- the total.

-- How many rows one user may hold.
--
-- The design is one row per user, so more than one is either a bug or someone
-- probing. A constraint cannot see other rows, so this is a trigger.
create or replace function public.enforce_sync_state_row_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.sync_state where user_id = new.user_id) > 1 then
    raise exception 'sync_state allows one row per user';
  end if;
  return new;
end;
$$;

create trigger sync_state_row_limit
  after insert on public.sync_state
  for each row execute function public.enforce_sync_state_row_limit();

-- Write rate.
--
-- The client debounces and collapses edits, so a legitimate device writes every
-- few seconds at worst. Anything faster is a loop or an attempt to run up the
-- bill, and rejecting it costs a real user nothing: the queue holds the
-- snapshot and retries with backoff, which is exactly what it was built to do.
create or replace function public.enforce_sync_state_write_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.updated_at > now() - interval '2 seconds' then
    raise exception 'sync_state write rate exceeded; retry shortly';
  end if;
  return new;
end;
$$;

create trigger sync_state_write_rate
  before update on public.sync_state
  for each row execute function public.enforce_sync_state_write_rate();

-- Reclaim abandoned rows.
--
-- An anonymous identity lives in one browser's storage. When that storage is
-- cleared the row becomes unreachable by anyone, for ever — it cannot be read,
-- claimed or deleted, because the only key to it is gone. Without this the
-- table only grows, and every row of it is garbage.
--
-- A year is deliberately generous: the entire point of the persistence work is
-- that someone returning after a long absence still finds their settings.
create or replace function public.purge_abandoned_sync_state()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from public.sync_state where updated_at < now() - interval '365 days';
  get diagnostics removed = row_count;
  return removed;
end;
$$;

comment on function public.purge_abandoned_sync_state is
  'Deletes rows untouched for a year. Schedule via pg_cron, or call manually.';

-- Not granted to anon or authenticated: this is maintenance, not an API.
revoke all on function public.purge_abandoned_sync_state() from public;
