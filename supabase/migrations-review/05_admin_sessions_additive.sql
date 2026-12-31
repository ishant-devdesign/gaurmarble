-- Additive preparation. Run only after backup and checking actual auth.sessions schema.
-- Does not change existing catalogue RLS until 06_session_policy_activation.sql.
begin;
set local lock_timeout='5s';
do $$
begin
 if to_regclass('auth.sessions') is null or not exists(
   select 1 from information_schema.columns where table_schema='auth' and table_name='sessions' and column_name='created_at'
 ) then raise exception 'Expected Supabase auth.sessions schema missing'; end if;
end $$;
create table public.admin_owners (
  email text primary key references public.admin_emails(email) on delete restrict,
  designated_at timestamptz not null default now()
);
create table public.admin_login_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  device text,
  browser text,
  operating_system text,
  ip_address inet,
  city text,
  region text,
  country text,
  login_at timestamptz not null,
  first_seen_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text check (end_reason in ('signed_out','remotely_ended','auth_expired'))
);
create index admin_login_sessions_user_idx on public.admin_login_sessions(user_id,last_active_at desc);
create index admin_login_sessions_ended_idx on public.admin_login_sessions(ended_at) where ended_at is not null;
-- Minimal security tombstone, no device/IP/email/location fields. Retain only while
-- Supabase Auth session remains; prevents a refresh token recreating an ended session.
create table public.admin_session_revocations (
  session_id uuid primary key,
  revoked_at timestamptz not null default now()
);
alter table public.admin_owners enable row level security;
alter table public.admin_login_sessions enable row level security;
alter table public.admin_session_revocations enable row level security;
revoke all on table public.admin_owners, public.admin_login_sessions, public.admin_session_revocations from public,anon,authenticated;
grant select on public.admin_login_sessions to authenticated;
grant select on public.admin_owners,public.admin_login_sessions to service_role;
-- All mutating RPCs execute only when called by backend service_role. No public/anon auth.
create or replace function public.gaur_record_admin_session(
 p_session_id uuid,p_user_id uuid,p_email text,p_device text,p_browser text,p_os text,
 p_ip inet,p_city text,p_region text,p_country text
) returns boolean
language plpgsql security definer set search_path='' as $$
declare login_time timestamptz; recorded uuid;
begin
 if not exists(select 1 from public.admin_emails a where lower(a.email)=lower(p_email)) then return false; end if;
 select s.created_at into login_time from auth.sessions s where s.id=p_session_id and s.user_id=p_user_id;
 if not found or login_time is null then return false; end if;
 if exists(select 1 from public.admin_session_revocations r where r.session_id=p_session_id) then return false; end if;
 insert into public.admin_login_sessions as sessions(session_id,user_id,email,device,browser,operating_system,ip_address,city,region,country,login_at)
 values(p_session_id,p_user_id,lower(p_email),left(p_device,48),left(p_browser,48),left(p_os,48),p_ip,left(p_city,120),left(p_region,16),left(p_country,2),login_time)
 on conflict(session_id) do update set
  last_active_at=case when sessions.last_active_at<now()-interval '60 seconds' then now() else sessions.last_active_at end
 where sessions.user_id=p_user_id and sessions.email=lower(p_email) and sessions.ended_at is null
 returning session_id into recorded;
 return recorded is not null;
end $$;

create or replace function public.gaur_end_admin_session(
 p_actor_session uuid,p_actor_user uuid,p_target_session uuid,p_end_current boolean default false
) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor public.admin_login_sessions%rowtype; target public.admin_login_sessions%rowtype; actor_owner boolean; target_owner boolean;
begin
 select * into actor from public.admin_login_sessions where session_id=p_actor_session and user_id=p_actor_user and ended_at is null;
 if not found or not exists(select 1 from auth.sessions where id=p_actor_session and user_id=p_actor_user)
    or not exists(select 1 from public.admin_emails where lower(email)=actor.email)
    or exists(select 1 from public.admin_session_revocations where session_id=p_actor_session) then return false; end if;
 select * into target from public.admin_login_sessions where session_id=p_target_session;
 if not found then return false; end if;
 if p_actor_session=p_target_session and not p_end_current then return false; end if;
 if p_end_current and p_actor_session<>p_target_session then return false; end if;
 select exists(select 1 from public.admin_owners where lower(email)=actor.email) into actor_owner;
 select exists(select 1 from public.admin_owners where lower(email)=target.email) into target_owner;
 -- Each admin can end their other devices. Owners can end non-owner devices.
 -- Do not allow one owner to forcibly end another owner's session.
 if target.user_id<>p_actor_user and (not actor_owner or target_owner) then return false; end if;
 insert into public.admin_session_revocations(session_id) values(p_target_session) on conflict do nothing;
 update public.admin_login_sessions set ended_at=coalesce(ended_at,now()),
 end_reason=coalesce(end_reason,case when p_end_current then 'signed_out' else 'remotely_ended' end)
 where session_id=p_target_session;
 return true;
end $$;

create or replace function public.gaur_cleanup_admin_sessions()
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.admin_login_sessions a set ended_at=now(),end_reason='auth_expired'
 where ended_at is null and not exists(select 1 from auth.sessions s where s.id=a.session_id and s.user_id=a.user_id);
 delete from public.admin_login_sessions where ended_at<now()-interval '30 days';
 -- Revocation tombstones can be discarded only after underlying Auth session is gone.
 delete from public.admin_session_revocations r where not exists(select 1 from auth.sessions s where s.id=r.session_id);
end $$;

revoke all on function public.gaur_record_admin_session(uuid,uuid,text,text,text,text,inet,text,text,text) from public,anon,authenticated;
revoke all on function public.gaur_end_admin_session(uuid,uuid,uuid,boolean) from public,anon,authenticated;
revoke all on function public.gaur_cleanup_admin_sessions() from public,anon,authenticated;
grant execute on function public.gaur_record_admin_session(uuid,uuid,text,text,text,text,inet,text,text,text) to service_role;
grant execute on function public.gaur_end_admin_session(uuid,uuid,uuid,boolean) to service_role;
grant execute on function public.gaur_cleanup_admin_sessions() to service_role;
commit;
