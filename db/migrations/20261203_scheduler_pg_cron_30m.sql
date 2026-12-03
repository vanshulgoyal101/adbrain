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

  -- Spend enforcement stays at 15 minutes; the other jobs carry the CPU reduction.
  perform cron.schedule('adbrain-enforce-spend', '*/15 * * * *', $job$select private.call_cron_route('/api/cron/enforce-spend')$job$);
  perform cron.schedule('adbrain-sync-leads', '5,35 * * * *', $job$select private.call_cron_route('/api/cron/sync-leads')$job$);
  perform cron.schedule('adbrain-refresh-results', '10 * * * *', $job$select private.call_cron_route('/api/cron/refresh-results')$job$);
  perform cron.schedule('adbrain-dispatch-workflows', '12,42 * * * *', $job$select private.call_cron_route('/api/cron/dispatch-workflows')$job$);
  if
    (select count(*) from cron.job
      where jobname in ('adbrain-enforce-spend', 'adbrain-sync-leads', 'adbrain-refresh-results', 'adbrain-dispatch-workflows')
        and active
        and (
          (jobname = 'adbrain-enforce-spend' and schedule = '*/15 * * * *')
          or (jobname = 'adbrain-sync-leads' and schedule = '5,35 * * * *')
          or (jobname = 'adbrain-refresh-results' and schedule = '10 * * * *')
          or (jobname = 'adbrain-dispatch-workflows' and schedule = '12,42 * * * *')
        )
    ) <> 4
  then
    raise exception 'Scheduler jobs were not installed with the expected active schedules.';
  end if;
end;
$do$;
commit;
