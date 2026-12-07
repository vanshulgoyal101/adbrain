begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- #3476: the weekly cap's currency, stamped from the ad account when the owner saves it. weekly_cap_rupees keeps its
-- name and holds the cap in whole units of this currency. Existing caps were all set in rupees, so the default is INR.
alter table public.spend_limits add column if not exists weekly_cap_currency text not null default 'INR';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'spend_limits_cap_currency_code') then
    alter table public.spend_limits add constraint spend_limits_cap_currency_code check (weekly_cap_currency ~ '^[A-Z]{3}$');
  end if;
end $$;

commit;
