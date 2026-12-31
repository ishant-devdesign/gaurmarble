-- Reviewed privacy retention update: only ended session history older than 24h
-- is removed. Minimal revocation markers survive for as long as auth.sessions.
begin;
set local lock_timeout='5s';
create or replace function public.gaur_cleanup_admin_sessions()
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.admin_login_sessions a set ended_at=now(),end_reason='auth_expired'
 where ended_at is null and not exists(select 1 from auth.sessions s where s.id=a.session_id and s.user_id=a.user_id);
 delete from public.admin_login_sessions where ended_at<=now()-interval '24 hours';
 delete from public.admin_session_revocations r where not exists(select 1 from auth.sessions s where s.id=r.session_id);
end $$;
revoke all on function public.gaur_cleanup_admin_sessions() from public,anon,authenticated;
grant execute on function public.gaur_cleanup_admin_sessions() to service_role;
-- Replace the existing retention schedule by name when pg_cron is installed.
-- In deployments without pg_cron the authenticated API also performs cleanup;
-- the UI filters out aged rows immediately regardless of schedule.
do $$
begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
   perform cron.schedule('gaur-admin-session-retention','*/10 * * * *',$cron$select public.gaur_cleanup_admin_sessions();$cron$);
 end if;
end $$;
select public.gaur_cleanup_admin_sessions();
commit;
