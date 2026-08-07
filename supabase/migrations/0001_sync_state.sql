-- Preference sync.
--
-- One row per user, holding a JSON document of the fields `src/lib/sync/syncable.ts`
-- permits to leave the device. Deliberately not one row per key: a user's whole
-- synced state is a few kilobytes, and a single row makes the read one request
-- and the write atomic, so two devices can never observe a half-applied state.
--
-- File contents are never stored here, and neither are filenames. That is
-- enforced on the client by the allow-list, and the shape of this table gives
-- the server no place to put them either — there is no blob column and no
-- documents table.

create table if not exists public.sync_state (
  -- The anonymous Supabase user. Cascade so deleting the account deletes the
  -- data with it, rather than leaving rows nobody can reach or audit.
  user_id uuid primary key references auth.users (id) on delete cascade,

  -- The permitted subset, keyed by storage key. Validated on the client, and
  -- size-capped below because an anonymous identity anyone can mint means an
  -- unbounded row is an unbounded bill.
  state jsonb not null default '{}'::jsonb,

  -- Set by the client from its own clock, for last-write-wins per field.
  -- Server time is authoritative for ordering; this records intent.
  updated_at timestamptz not null default now(),

  constraint sync_state_size check (pg_column_size(state) <= 262144)
);

comment on table public.sync_state is
  'Per-user preference sync. Never contains file contents or filenames; see src/lib/sync/syncable.ts.';

-- Row-level security.
--
-- The only thing standing between one anonymous user and another's row. Enabled
-- before any policy exists, so a mistake below fails closed rather than open.
alter table public.sync_state enable row level security;

-- Force RLS for the table owner too. Without this a privileged connection
-- bypasses every policy, which is exactly the connection an accident uses.
alter table public.sync_state force row level security;

create policy sync_state_select_own
  on public.sync_state for select
  to authenticated
  using (auth.uid() = user_id);

create policy sync_state_insert_own
  on public.sync_state for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy sync_state_update_own
  on public.sync_state for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy sync_state_delete_own
  on public.sync_state for delete
  to authenticated
  using (auth.uid() = user_id);

-- No policy for `anon`. An unauthenticated caller can reach nothing, which is
-- the default this table needs: anonymous *auth* still produces a real
-- authenticated JWT, so opting into sync does not require weakening this.

-- Keep `updated_at` honest. A client that forgets to send it, or sends a time
-- from a wrong clock, must not be able to win a conflict it should have lost.
create or replace function public.touch_sync_state()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger sync_state_touch
  before insert or update on public.sync_state
  for each row execute function public.touch_sync_state();
