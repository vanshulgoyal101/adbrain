begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- #3667: production moved to https://adbrain.ca; adbrain.vanshul.com now 308-redirects there and pg_net drops
-- the Authorization header on the cross-host hop, so every scheduled call got 401 since the Dec 14 move.
-- Same function, same signature and grants; only the host changes.
create or replace function private.call_cron_route(p_path text)
returns bigint language plpgsql set search_path = '' as $fn$
declare
  v_secret text;
begin
  if p_path !~ '^/api/cron/[a-z-]+$' or to_regclass('vault.decrypted_secrets') is null then return null; end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'adbrain_cron_secret';
  if v_secret is null then return null; end if;
  return net.http_get(
    url := 'https://adbrain.ca' || p_path,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 70000
  );
end;
$fn$;
revoke all on function private.call_cron_route(text) from public, anon, authenticated, service_role;

commit;
