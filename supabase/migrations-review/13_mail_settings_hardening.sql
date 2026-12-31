-- Additive owner-only credential mutation. No existing settings values are changed.
-- Apply before deploying the new mail settings endpoint; deploy the validated send path immediately.
begin;
set local lock_timeout='5s';
revoke update on table public.system_settings from public,anon,authenticated;
revoke update (id,system_email,email_app_password,smtp_host,smtp_port,smtp_secure,from_name,reply_to,created_at,updated_at)
 on table public.system_settings from public,anon,authenticated;
drop policy if exists gaur_settings_admin_update on public.system_settings;

create or replace function public.gaur_update_mail_settings(
 p_session_id uuid,p_user_id uuid,p_email text,p_id uuid,
 p_system_email text,p_smtp_host text,p_smtp_port integer,p_smtp_secure boolean,
 p_from_name text,p_reply_to text,p_new_password text
) returns boolean language plpgsql security definer set search_path='' as $$
declare current_record public.system_settings%rowtype;
declare permitted_session uuid;
declare email_pattern constant text := '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$';
begin
 select s.session_id into permitted_session
 from public.admin_login_sessions s
 join public.admin_emails a on lower(a.email)=s.email
 join public.admin_owners o on lower(o.email)=s.email
 join auth.sessions actual on actual.id=s.session_id and actual.user_id=s.user_id
 where s.session_id=p_session_id and s.user_id=p_user_id and s.email=lower(p_email)
   and s.ended_at is null and not exists(select 1 from public.admin_session_revocations r where r.session_id=s.session_id)
 for update of s;
 if not found then raise exception 'Owner access required' using errcode='42501'; end if;
 if p_system_email is null or char_length(p_system_email)>254 or p_system_email !~ email_pattern
   or p_smtp_host is null or p_smtp_host not in ('smtp.gmail.com','smtp-relay.gmail.com','smtp.mail.yahoo.com','smtp.mail.yahoo.co.in','smtp.zoho.in','smtppro.zoho.in','smtp.zoho.com','smtppro.zoho.com','smtp.zoho.eu','smtppro.zoho.eu','smtp.office365.com','smtp-mail.outlook.com')
   or p_smtp_port is null or p_smtp_port not in (465,587) or p_smtp_secure is null or (p_smtp_port=465)<>p_smtp_secure
   or p_from_name is null or char_length(p_from_name)>120 or p_from_name ~ '[[:cntrl:]]'
   or (p_reply_to is not null and (char_length(p_reply_to)>254 or p_reply_to !~ email_pattern))
   or (p_new_password is not null and (char_length(p_new_password)>1024 or btrim(p_new_password)='' or p_new_password ~ '[[:cntrl:]]'))
 then raise exception 'Invalid SMTP settings' using errcode='22023'; end if;
 select * into current_record from public.system_settings where id=p_id for update;
 if not found then return false; end if;
 if p_new_password is null and (
   lower(current_record.system_email) is distinct from lower(p_system_email)
   or lower(coalesce(nullif(btrim(current_record.smtp_host),''),'smtp.gmail.com')) is distinct from p_smtp_host
   or current_record.email_app_password is null or btrim(current_record.email_app_password)=''
 ) then raise exception 'Fresh app password required' using errcode='22023'; end if;
 update public.system_settings set system_email=p_system_email,smtp_host=p_smtp_host,smtp_port=p_smtp_port,smtp_secure=p_smtp_secure,
 from_name=p_from_name,reply_to=p_reply_to,email_app_password=coalesce(p_new_password,current_record.email_app_password),updated_at=clock_timestamp()
 where id=p_id;
 return found;
end $$;
revoke all on function public.gaur_update_mail_settings(uuid,uuid,text,uuid,text,text,integer,boolean,text,text,text) from public,anon,authenticated;
grant execute on function public.gaur_update_mail_settings(uuid,uuid,text,uuid,text,text,integer,boolean,text,text,text) to service_role;
commit;
