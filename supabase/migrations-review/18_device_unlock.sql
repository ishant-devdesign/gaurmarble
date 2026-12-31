-- Optional per-login device screen lock. Supabase Auth remains the authority.
-- Apply before deploying the matching application. Transactional, no change for unenrolled sessions.
begin;
set local lock_timeout='5s';
create table public.admin_device_unlock (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  device_hash text not null check (device_hash ~ '^[a-f0-9]{64}$'),
  enabled boolean not null default false,
  dismissed boolean not null default false,
  pin_hash text,
  credential_id text,
  credential_key text,
  credential_counter bigint not null default 0 check (credential_counter>=0),
  challenge text,
  challenge_kind text check (challenge_kind in ('register','authenticate')),
  challenge_expires_at timestamptz,
  unlock_until timestamptz,
  lock_version bigint not null default 0 check (lock_version>=0),
  pin_attempts integer not null default 0 check (pin_attempts between 0 and 5),
  check (not enabled or pin_hash is not null or credential_id is not null),
  check ((credential_id is null)=(credential_key is null))
);
alter table public.admin_device_unlock enable row level security;
revoke all on public.admin_device_unlock from public,anon,authenticated;
grant select,insert,update,delete on public.admin_device_unlock to service_role;
-- Gate every existing admin RLS policy when the optional per-session lock is enabled.
-- Unenrolled sessions continue to work exactly as before.
create or replace function gaur_security.is_admin()
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
   select 1 from public.admin_emails a
   join public.admin_login_sessions s on s.email=lower(a.email)
   join auth.sessions actual on actual.id=s.session_id and actual.user_id=s.user_id
   where lower(a.email)=lower(coalesce(auth.jwt()->>'email',''))
     and s.user_id=auth.uid()
     and s.session_id::text=coalesce(auth.jwt()->>'session_id','')
     and s.ended_at is null
     and not exists(select 1 from public.admin_session_revocations r where r.session_id=s.session_id)
     and not exists(select 1 from public.admin_device_unlock d where d.session_id=s.session_id
       and d.enabled and (d.unlock_until is null or d.unlock_until<=now()))
 );
$$;
revoke all on function gaur_security.is_admin() from public;
grant execute on function gaur_security.is_admin() to authenticated;

-- All RPCs server-only. Lock versions make in-flight authentication/renewal unable
-- to override a newer lock; expired lease is never silently refreshed.
create or replace function public.gaur_lock_admin_device(p_session uuid,p_device_hash text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.admin_device_unlock set unlock_until=null,lock_version=lock_version+1,
 challenge=null,challenge_kind=null,challenge_expires_at=null
 where session_id=p_session and device_hash=p_device_hash and enabled
 and (unlock_until is not null or challenge is not null);
 return found;
end $$;
create or replace function public.gaur_renew_admin_device(p_session uuid,p_device_hash text,p_version bigint)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.admin_device_unlock set unlock_until=clock_timestamp()+interval '2 minutes'
 where session_id=p_session and device_hash=p_device_hash and enabled and lock_version=p_version
 and unlock_until>clock_timestamp();
 return found;
end $$;
-- Reserve before deriving/checking the PIN, atomically, across tabs and instances.
-- Five consecutive attempts maximum per protected login session; fresh verified
-- email sign-in is the recovery route, and successful verification resets attempts.
create or replace function public.gaur_reserve_admin_pin(p_session uuid,p_device_hash text,p_version bigint)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.admin_device_unlock set pin_attempts=pin_attempts+1
 where session_id=p_session and device_hash=p_device_hash and enabled
 and lock_version=p_version and pin_hash is not null and pin_attempts<5
 and (unlock_until is null or unlock_until<=clock_timestamp());
 return found;
end $$;
create or replace function public.gaur_finish_admin_unlock(p_session uuid,p_device_hash text,p_version bigint,p_counter bigint default null)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.admin_device_unlock set unlock_until=clock_timestamp()+interval '2 minutes',
 pin_attempts=0,credential_counter=coalesce(p_counter,credential_counter),
 lock_version=lock_version+1,challenge=null,challenge_kind=null,challenge_expires_at=null
 where session_id=p_session and device_hash=p_device_hash and enabled and lock_version=p_version
 and (p_counter is null or p_counter>=credential_counter)
 and (unlock_until is null or unlock_until<=clock_timestamp());
 return found;
end $$;
revoke all on function public.gaur_lock_admin_device(uuid,text),public.gaur_renew_admin_device(uuid,text,bigint),public.gaur_reserve_admin_pin(uuid,text,bigint),public.gaur_finish_admin_unlock(uuid,text,bigint,bigint) from public,anon,authenticated;
grant execute on function public.gaur_lock_admin_device(uuid,text),public.gaur_renew_admin_device(uuid,text,bigint),public.gaur_reserve_admin_pin(uuid,text,bigint),public.gaur_finish_admin_unlock(uuid,text,bigint,bigint) to service_role;
commit;
