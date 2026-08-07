-- Rollback for 0001_sync_state.sql.
--
-- Written at the same time as the migration rather than when it is needed.
-- A rollback authored under pressure, against a schema whose details nobody
-- remembers, is how a recovery turns into a second incident.
--
-- Dropping the table takes the user data with it. That is correct here — the
-- data is a cache of state each device already holds locally — but it is worth
-- stating plainly, because it is not true of most tables.

drop trigger if exists sync_state_touch on public.sync_state;
drop function if exists public.touch_sync_state();
drop table if exists public.sync_state;
