begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- #2908: an owner answers a lead alert on WhatsApp ("1" real, "2" not real). Service only. The reply must quote
-- the alert (p_reply_to is that alert's WhatsApp message id) and come from the business's verified, opted-in
-- number, so it can only touch the one lead that alert was about. It moves a lead still 'new' or 'contacted' to
-- 'qualified' or 'closed'; a lead further along is left alone. No Meta write, no money.
create or replace function public.owner_alert_reply(p_phone text, p_reply_to text, p_choice text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  alert record;
  changed integer;
begin
  if coalesce(p_phone, '') !~ '^\+[1-9][0-9]{6,14}$' or coalesce(length(p_reply_to), 0) not between 1 and 256
     or p_choice not in ('real', 'not_real') then
    return 'ignored';
  end if;
  select sends.business_id, sends.dedupe_key into alert
  from public.owner_alert_sends sends
  join public.owner_alert_prefs prefs on prefs.business_id = sends.business_id
  where sends.wa_message_id = p_reply_to and sends.kind = 'lead' and sends.state = 'sent'
    and prefs.phone_e164 = p_phone and prefs.verified_at is not null and prefs.opted_out_at is null
  limit 1;
  if not found then return 'ignored'; end if;
  update public.leads set workflow_status = case p_choice when 'real' then 'qualified' else 'closed' end
  where business_id = alert.business_id and meta_lead_id = alert.dedupe_key and workflow_status in ('new', 'contacted');
  get diagnostics changed = row_count;
  return case when changed > 0 then 'marked_' || p_choice else 'unchanged' end;
end;
$$;

revoke all on function public.owner_alert_reply(text, text, text) from public, anon, authenticated;
grant execute on function public.owner_alert_reply(text, text, text) to service_role;

-- Service only: "results" from p_phone, answered only when the number belongs to exactly one business. The last 7 days of the enquiries the verified, opted-in number's business
-- holds, counted from the database (no Meta call). Null for an unknown, unverified or opted-out number.
-- "Real" = qualified, booked or customer; a Meta form lead counts once the owner has marked it so.
create or replace function public.owner_alert_results(p_phone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  prefs record;
begin
  if coalesce(p_phone, '') !~ '^\+[1-9][0-9]{6,14}$' then return null; end if;
  -- One number may be verified for several businesses; never guess which one the owner means.
  select min(business_id::text)::uuid as business_id, min(language) as language, count(*) as matches into prefs
  from public.owner_alert_prefs
  where phone_e164 = p_phone and verified_at is not null and opted_out_at is null;
  if prefs.matches <> 1 then return null; end if;
  return (with latest as (
      select distinct on (r.campaign_id) r.spend, r.conversations
      from public.campaign_results r join public.campaigns c on c.id = r.campaign_id
      where c.business_id = prefs.business_id order by r.campaign_id, r.fetched_at desc)
    select jsonb_build_object(
    'language', prefs.language,
    'total', count(*),
    'real', count(*) filter (where workflow_status in ('qualified', 'booked', 'customer')),
    'booked', count(*) filter (where workflow_status in ('booked', 'customer')),
    -- #2967: the campaigns' totals so far (each one's latest Meta read, as the results card shows) and every enquiry marked real.
    'spend', (select coalesce(sum(spend), 0) from latest),
    'chats', (select coalesce(sum(conversations), 0) from latest),
    'real_all', (select count(*) from public.leads where business_id = prefs.business_id and workflow_status in ('qualified', 'booked', 'customer')))
  from public.leads where business_id = prefs.business_id and coalesce(created_time, created_at) >= now() - interval '7 days');
end;
$$;

revoke all on function public.owner_alert_results(text) from public, anon, authenticated;
grant execute on function public.owner_alert_results(text) to service_role;

commit;
