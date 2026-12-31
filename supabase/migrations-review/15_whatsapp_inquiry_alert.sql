-- Optional internal WhatsApp alerts, disabled unless separately configured.
-- Additive only: no inquiry records, credentials, email statuses or policies changed.
-- Apply after 01; no Meta request is made by this migration.
begin;
set local lock_timeout = '5s';

-- Separate delivery ledger; no content, recipient, token or provider response.
-- Keep the request-id tombstone even if an administrator deletes the inquiry:
-- an old request ID must never cause a new WhatsApp attempt.
create table if not exists public.gaur_whatsapp_alerts (
  request_id uuid primary key,
  utc_day date not null,
  status text not null check (status in ('claimed','accepted','failed','unknown','skipped')),
  skip_reason text check (skip_reason in ('config','quota')),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  check ((status = 'skipped') = (skip_reason is not null)),
  check ((status = 'claimed') = (finished_at is null))
);
create table if not exists public.gaur_whatsapp_alert_quota (
  utc_day date primary key,
  used integer not null check (used between 1 and 10)
);
alter table public.gaur_whatsapp_alerts enable row level security;
alter table public.gaur_whatsapp_alert_quota enable row level security;
revoke all on public.gaur_whatsapp_alerts, public.gaur_whatsapp_alert_quota from public, anon, authenticated, service_role;
grant select on public.gaur_whatsapp_alerts, public.gaur_whatsapp_alert_quota to service_role;

create or replace function public.gaur_claim_whatsapp_alert(p_request_id uuid,p_skip boolean)
returns text language plpgsql security definer set search_path='' as $$
declare
  day_utc date := (clock_timestamp() at time zone 'UTC')::date;
  reserved integer;
begin
  if p_request_id is null or p_skip is null or not exists (select 1 from public.contact_messages where request_id=p_request_id) then
    return 'missing';
  end if;
  -- Insert claim before reserving quota. Concurrent duplicates only see the
  -- pre-existing tombstone; skipped/failed/unknown attempts are never reclaimed.
  insert into public.gaur_whatsapp_alerts(request_id,utc_day,status,skip_reason,finished_at)
  values(p_request_id,day_utc,case when p_skip then 'skipped' else 'claimed' end,
      case when p_skip then 'config' else null end,case when p_skip then now() else null end)
  on conflict(request_id) do nothing;
  if not found then return 'duplicate'; end if;
  if p_skip then return 'skipped'; end if;
  -- Atomic row-level reservation across isolates and concurrent inquiries.
  insert into public.gaur_whatsapp_alert_quota as q(utc_day,used) values(day_utc,1)
  on conflict(utc_day) do update set used=q.used+1 where q.used<10
  returning used into reserved;
  if reserved is null then
    update public.gaur_whatsapp_alerts set status='skipped',skip_reason='quota',finished_at=now() where request_id=p_request_id;
    return 'skipped';
  end if;
  return 'claimed';
end;
$$;
revoke all on function public.gaur_claim_whatsapp_alert(uuid,boolean) from public,anon,authenticated;
grant execute on function public.gaur_claim_whatsapp_alert(uuid,boolean) to service_role;

create or replace function public.gaur_finish_whatsapp_alert(p_request_id uuid,p_status text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_status is null or p_status not in ('accepted','failed','unknown') then return false; end if;
  update public.gaur_whatsapp_alerts set status=p_status,finished_at=now()
  where request_id=p_request_id and status='claimed';
  return found;
end;
$$;
revoke all on function public.gaur_finish_whatsapp_alert(uuid,text) from public,anon,authenticated;
grant execute on function public.gaur_finish_whatsapp_alert(uuid,text) to service_role;
commit;
