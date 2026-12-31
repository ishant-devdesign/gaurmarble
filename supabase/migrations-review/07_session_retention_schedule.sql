-- Run only after owner verifies/enables Supabase pg_cron.
-- Daily retention is a deployment prerequisite; do not assume cron availability.
do $$
begin
 if not exists(select 1 from pg_extension where extname='pg_cron') then
   raise exception 'Enable pg_cron using the authorized Supabase project settings first';
 end if;
end $$;
select cron.schedule('gaur-admin-session-retention','25 3 * * *',$$select public.gaur_cleanup_admin_sessions();$$);
