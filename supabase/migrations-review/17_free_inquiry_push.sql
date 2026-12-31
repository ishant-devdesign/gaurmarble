-- Opt-in, session-bound browser push. No public or authenticated direct DB access.
begin;
set local lock_timeout='5s';
create table public.admin_push_keys (
 singleton boolean primary key default true check(singleton),
 public_key text not null, private_key text not null
);
create table public.admin_push_subscriptions (
 session_id uuid primary key references public.admin_login_sessions(session_id) on delete cascade,
 endpoint text not null unique check(length(endpoint)<=2048),
 p256dh text not null check(length(p256dh)<=100),
 auth text not null check(length(auth)<=40),
 created_at timestamptz not null default now()
);
create table public.admin_push_alerts (
 request_id uuid primary key references public.contact_messages(request_id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.admin_push_keys enable row level security;
alter table public.admin_push_subscriptions enable row level security;
alter table public.admin_push_alerts enable row level security;
revoke all on public.admin_push_keys,public.admin_push_subscriptions,public.admin_push_alerts from public,anon,authenticated;
grant select,insert on public.admin_push_keys to service_role;
grant select,insert,update,delete on public.admin_push_subscriptions to service_role;
grant select,insert on public.admin_push_alerts to service_role;
-- The app obtains candidates only when an authentic saved inquiry exists and a
-- bounded, durable allocation succeeds. Disabled/revoked/deleted sessions never qualify.
create function public.gaur_claim_push_alert(p_request_id uuid)
returns table(session_id uuid,endpoint text,p256dh text,auth text)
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
 return query select p.session_id,p.endpoint,p.p256dh,p.auth from public.admin_push_subscriptions p
 join public.admin_login_sessions l on l.session_id=p.session_id
 join auth.sessions s on s.id=l.session_id and s.user_id=l.user_id
 join public.admin_emails a on lower(a.email)=lower(l.email)
 where l.ended_at is null and not exists(select 1 from public.admin_session_revocations r where r.session_id=l.session_id)
 order by p.created_at desc limit 20;
end $$;
revoke all on function public.gaur_claim_push_alert(uuid) from public,anon,authenticated;
grant execute on function public.gaur_claim_push_alert(uuid) to service_role;
commit;
