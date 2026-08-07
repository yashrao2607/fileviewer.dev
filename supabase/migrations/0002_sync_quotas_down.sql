-- Rollback for 0002_sync_quotas.sql.
--
-- Removes the limits without touching the table or any user's data: dropping a
-- constraint must never be the thing that deletes rows. After this the schema is
-- exactly what 0001 left behind.

drop trigger if exists sync_state_write_rate on public.sync_state;
drop trigger if exists sync_state_row_limit on public.sync_state;
drop function if exists public.enforce_sync_state_write_rate();
drop function if exists public.enforce_sync_state_row_limit();
drop function if exists public.purge_abandoned_sync_state();
