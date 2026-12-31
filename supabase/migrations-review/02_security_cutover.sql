-- Stage 2: coordinated permission cutover. Review project/bucket/policies first.
-- Prerequisites: backup, 01 applied, new server build configured with server-only
-- service role key; otherwise legacy public inquiry and OTP preflight fail closed.
begin;
set local lock_timeout = '5s';
-- Assert known schema/bucket rather than creating fictional tables.
do $$
begin
  if exists (
    select 1 from (values ('admin_emails'),('catalogue_entries'),('contact_messages'),
      ('entry_tags'),('system_settings'),('tag_groups'),('tags')) as expected(name)
    where to_regclass('public.' || expected.name) is null
  ) then raise exception 'Expected public tables missing'; end if;
  if not exists(select 1 from storage.buckets where id = 'catalogue-images' and public is true)
  then raise exception 'Expected public catalogue-images bucket missing'; end if;
  if exists (
    select 1 from pg_policies where schemaname='public' and tablename in
      ('admin_emails','catalogue_entries','contact_messages','entry_tags','system_settings','tag_groups','tags')
  ) then raise exception 'Unexpected existing public policies; inspect before replacing'; end if;
end $$;

-- The signed JWT claim supplies email; null auth UID prevents anonymous role elevation.
-- SECURITY DEFINER reads only allowlist membership, never returns email/rows.
create schema if not exists gaur_security;
revoke all on schema gaur_security from public;
grant usage on schema gaur_security to authenticated;
create or replace function gaur_security.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (
      select 1 from public.admin_emails a
      where lower(a.email) = lower(coalesce(auth.jwt()->>'email',''))
    );
$$;
revoke all on function gaur_security.is_admin() from public;
grant execute on function gaur_security.is_admin() to authenticated;

-- Explicitly remove PUBLIC/anon/authenticated grants, including TRUNCATE, TRIGGER,
-- REFERENCES and writes. RLS alone does not cover TRUNCATE.
revoke all privileges on table public.admin_emails, public.catalogue_entries,
  public.contact_messages, public.entry_tags, public.system_settings,
  public.tag_groups, public.tags from public, anon, authenticated;
grant select on table public.catalogue_entries, public.entry_tags, public.tag_groups, public.tags to anon;
grant select, insert, update, delete on table public.catalogue_entries, public.entry_tags, public.tag_groups, public.tags to authenticated;
grant select on table public.admin_emails to authenticated;
grant select, update, delete on table public.contact_messages to authenticated;
grant select, update on table public.system_settings to authenticated;
-- Supabase server role bypasses RLS; this key is never exposed in client code.
grant select on table public.admin_emails, public.catalogue_entries, public.system_settings to service_role;
grant select, insert, update on table public.contact_messages to service_role;

alter table public.admin_emails enable row level security;
alter table public.catalogue_entries enable row level security;
alter table public.contact_messages enable row level security;
alter table public.entry_tags enable row level security;
alter table public.system_settings enable row level security;
alter table public.tag_groups enable row level security;
alter table public.tags enable row level security;

-- Self lookup is required by existing requireAdmin() using the user's JWT.
create policy gaur_allowlist_self on public.admin_emails for select to authenticated
using (auth.uid() is not null and lower(email) = lower(coalesce(auth.jwt()->>'email','')));

create policy gaur_catalogue_published on public.catalogue_entries for select to anon, authenticated
using (status = 'published');
create policy gaur_catalogue_admin on public.catalogue_entries for all to authenticated
using ((select gaur_security.is_admin())) with check ((select gaur_security.is_admin()));

create policy gaur_tag_groups_read on public.tag_groups for select to anon, authenticated using (true);
create policy gaur_tag_groups_admin on public.tag_groups for all to authenticated
using ((select gaur_security.is_admin())) with check ((select gaur_security.is_admin()));
create policy gaur_tags_read on public.tags for select to anon, authenticated using (true);
create policy gaur_tags_admin on public.tags for all to authenticated
using ((select gaur_security.is_admin())) with check ((select gaur_security.is_admin()));
create policy gaur_entry_tags_published on public.entry_tags for select to anon, authenticated
using (exists(select 1 from public.catalogue_entries e where e.id = entry_id and e.status = 'published'));
create policy gaur_entry_tags_admin on public.entry_tags for all to authenticated
using ((select gaur_security.is_admin())) with check ((select gaur_security.is_admin()));

create policy gaur_inquiry_admin_read on public.contact_messages for select to authenticated
using ((select gaur_security.is_admin()));
create policy gaur_inquiry_admin_update on public.contact_messages for update to authenticated
using ((select gaur_security.is_admin())) with check ((select gaur_security.is_admin()));
create policy gaur_inquiry_admin_delete on public.contact_messages for delete to authenticated
using ((select gaur_security.is_admin()));
create policy gaur_settings_admin_read on public.system_settings for select to authenticated
using ((select gaur_security.is_admin()));
create policy gaur_settings_admin_update on public.system_settings for update to authenticated
using ((select gaur_security.is_admin())) with check ((select gaur_security.is_admin()));

-- Known existing storage policies are dangerously unrestricted for signed-in users.
-- Drop only verified policies. Public bucket file URL retrieval bypasses object-list RLS;
-- admin can query/upload/update/delete its own catalogue prefix only.
drop policy if exists "Authenticated update & delete o2tqax_0" on storage.objects;
drop policy if exists "Authenticated update & delete o2tqax_1" on storage.objects;
drop policy if exists "Authenticated update & delete o2tqax_2" on storage.objects;
drop policy if exists "Authenticated upload o2tqax_0" on storage.objects;
drop policy if exists "Public read o2tqax_0" on storage.objects;
create policy gaur_catalogue_images_admin_read on storage.objects for select to authenticated
using (bucket_id = 'catalogue-images' and (select gaur_security.is_admin()));
create policy gaur_catalogue_images_admin_insert on storage.objects for insert to authenticated
with check (bucket_id = 'catalogue-images' and name like 'catalogue/%' and (select gaur_security.is_admin()));
create policy gaur_catalogue_images_admin_update on storage.objects for update to authenticated
using (bucket_id = 'catalogue-images' and name like 'catalogue/%' and (select gaur_security.is_admin()))
with check (bucket_id = 'catalogue-images' and name like 'catalogue/%' and (select gaur_security.is_admin()));
create policy gaur_catalogue_images_admin_delete on storage.objects for delete to authenticated
using (bucket_id = 'catalogue-images' and name like 'catalogue/%' and (select gaur_security.is_admin()));
commit;
