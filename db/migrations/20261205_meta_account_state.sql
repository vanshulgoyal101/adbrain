begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- #3321: the ad account's own state, stored when the connection is re-checked, so Home and the campaign can say what is
-- wrong between the owner and Meta (#3318) without a Graph call per page view. spend_cap and amount_spent are in the
-- account currency's minor unit (paise), as Meta returns them. Additive and nullable; null means "not read yet".
-- meta_connections stays service_role only (no RLS change); readers go through the server.
alter table public.meta_connections add column if not exists account_status smallint;
alter table public.meta_connections add column if not exists account_spend_cap bigint;
alter table public.meta_connections add column if not exists account_amount_spent bigint;
alter table public.meta_connections add column if not exists account_read_at timestamptz;

commit;
