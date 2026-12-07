begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- #3508: a business has a country and a timezone, so copy, dates, phone and compliance follow its market (src/domain/market.ts).
-- Ad money still follows the connected ad account. Additive: every existing business stays India (IN, Asia/Kolkata).
-- RLS is unchanged (the existing businesses policies cover the new columns).
alter table public.businesses add column if not exists country text not null default 'IN';
alter table public.businesses drop constraint if exists businesses_country_check;
alter table public.businesses add constraint businesses_country_check check (country in ('IN', 'CA', 'US'));
alter table public.businesses add column if not exists timezone text not null default 'Asia/Kolkata';
alter table public.businesses drop constraint if exists businesses_timezone_check;
alter table public.businesses add constraint businesses_timezone_check check (length(timezone) between 1 and 64);

commit;
