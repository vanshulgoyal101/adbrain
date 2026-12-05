begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- #2884: reduce pg_cron-originated Vercel calls while the Hobby CPU allowance is
-- constrained: enforce-spend, sync-leads and dispatch-workflows every 30 minutes,
-- refresh-results hourly. cron.schedule replaces a job with the same name, so reapplying is safe.
do $do$
declare
  v_preload text := coalesce(current_setting('shared_preload_libraries', true), '');
begin
  if v_preload !~ '\mpg_cron\M' or v_preload !~ '\mpg_net\M' then
    raise notice 'pg_cron or pg_net is not preloaded; scheduler cadence is unchanged.';
    return;
  end if;

  perform cron.schedule('adbrain-enforce-spend', '*/30 * * * *', $job$select private.call_cron_route('/api/cron/enforce-spend')$job$);
  perform cron.schedule('adbrain-sync-leads', '5,35 * * * *', $job$select private.call_cron_route('/api/cron/sync-leads')$job$);
  perform cron.schedule('adbrain-refresh-results', '10 * * * *', $job$select private.call_cron_route('/api/cron/refresh-results')$job$);
  perform cron.schedule('adbrain-dispatch-workflows', '12,42 * * * *', $job$select private.call_cron_route('/api/cron/dispatch-workflows')$job$);
end;
$do$;
commit;
