-- Activate only AFTER 05 and deployment of new verified-session API guard.
-- Owner designation is a separate manually approved SQL action (see docs).
begin;
set local lock_timeout='5s';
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
 );
$$;
revoke all on function gaur_security.is_admin() from public;
grant execute on function gaur_security.is_admin() to authenticated;
create or replace function gaur_security.is_owner()
returns boolean language sql stable security definer set search_path='' as $$
 select gaur_security.is_admin() and exists (
 select 1 from public.admin_owners o where lower(o.email)=lower(coalesce(auth.jwt()->>'email','')));
$$;
revoke all on function gaur_security.is_owner() from public;
grant execute on function gaur_security.is_owner() to authenticated;
-- Server enrollment no longer needs an anonymous/authenticated allowlist lookup.
drop policy if exists gaur_allowlist_self on public.admin_emails;
create policy gaur_allowlist_self on public.admin_emails for select to authenticated
using ((select gaur_security.is_admin()) and lower(email)=lower(coalesce(auth.jwt()->>'email','')));
create policy gaur_sessions_select on public.admin_login_sessions for select to authenticated
using ((select gaur_security.is_admin()) and (user_id=auth.uid() or (select gaur_security.is_owner())));
commit;
