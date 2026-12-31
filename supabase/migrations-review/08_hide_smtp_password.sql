-- Reproduce production's already-activated column-level SMTP protection for new environments.
-- Existing 02 RLS limits settings rows to active admin sessions via 06;
-- regular authenticated role must not be able to directly SELECT the stored app password.
begin;
set local lock_timeout = '5s';
revoke select on table public.system_settings from authenticated;
revoke select (email_app_password) on table public.system_settings from authenticated;
grant select (id,system_email,smtp_host,smtp_port,smtp_secure,from_name,reply_to,created_at,updated_at)
  on table public.system_settings to authenticated;
grant select on table public.system_settings to service_role;
commit;
