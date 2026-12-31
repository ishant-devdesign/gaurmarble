-- Per-device/session notification previews. Existing and new subscriptions
-- remain private unless an administrator explicitly chooses detailed previews.
begin;
set local lock_timeout='5s';
alter table public.admin_push_subscriptions
 add column detailed_preview boolean not null default false;
-- PostgreSQL cannot replace a function with a changed return type.
-- Preserve the existing claim ledger, rate limits and authorization checks.
drop function public.gaur_claim_push_alert(uuid);
create function public.gaur_claim_push_alert(p_request_id uuid)
returns table(session_id uuid,endpoint text,p256dh text,auth text,detailed_preview boolean)
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(40027317);
 if not exists(select 1 from public.admin_push_subscriptions p join public.admin_login_sessions l using(session_id)
   join auth.sessions s on s.id=l.session_id and s.user_id=l.user_id
   join public.admin_emails a on lower(a.email)=lower(l.email)
   where l.ended_at is null and not exists(select 1 from public.admin_session_revocations r where r.session_id=l.session_id)) then return; end if;
 if not exists(select 1 from public.contact_messages m where m.request_id=p_request_id) or
   (select count(*) from public.admin_push_alerts x where x.created_at>=now()-interval '24 hours')>=50 then return; end if;
 insert into public.admin_push_alerts(request_id) values(p_request_id) on conflict do nothing;
 if not found then return; end if;
 return query select p.session_id,p.endpoint,p.p256dh,p.auth,p.detailed_preview from public.admin_push_subscriptions p
 join public.admin_login_sessions l on l.session_id=p.session_id
 join auth.sessions s on s.id=l.session_id and s.user_id=l.user_id
 join public.admin_emails a on lower(a.email)=lower(l.email)
 where l.ended_at is null and not exists(select 1 from public.admin_session_revocations r where r.session_id=l.session_id)
 order by p.created_at desc limit 20;
end $$;
revoke all on function public.gaur_claim_push_alert(uuid) from public,anon,authenticated;
grant execute on function public.gaur_claim_push_alert(uuid) to service_role;
commit;
