-- EMERGENCY SAFE ROLLBACK: keep RLS and private data locked.
-- Do NOT restore insecure public grants or policies to roll back a deployment.
-- Roll back app deployment to previous build only if needed; legacy contact submission
-- and new OTP preflight may fail while private data remains secured.
-- Additive columns remain: dropping them after submissions would destroy data.
-- If RLS causes an unexpected problem, repair the specific narrow policy after review.
-- This executable rollback re-establishes the public stock read contract if a later
-- migration accidentally altered it, without reopening private records or writes.
begin;
set local lock_timeout = '5s';
grant select on public.catalogue_entries, public.entry_tags, public.tags, public.tag_groups to anon, authenticated;
drop policy if exists gaur_catalogue_published on public.catalogue_entries;
create policy gaur_catalogue_published on public.catalogue_entries for select to anon, authenticated using (status='published');
drop policy if exists gaur_entry_tags_published on public.entry_tags;
create policy gaur_entry_tags_published on public.entry_tags for select to anon, authenticated
using (exists(select 1 from public.catalogue_entries e where e.id = entry_id and e.status='published'));
drop policy if exists gaur_tags_read on public.tags;
create policy gaur_tags_read on public.tags for select to anon, authenticated using (true);
drop policy if exists gaur_tag_groups_read on public.tag_groups;
create policy gaur_tag_groups_read on public.tag_groups for select to anon, authenticated using (true);
commit;
