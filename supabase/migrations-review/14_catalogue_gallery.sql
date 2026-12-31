-- Additive catalogue photo gallery. image_url remains the starred card image.
-- Review after PR #8 migrations. No edits or deletions of existing catalogue data.
begin;
set local lock_timeout='5s';
create table public.catalogue_entry_gallery (
 entry_id uuid primary key references public.catalogue_entries(id) on delete cascade,
 photo_urls text[] not null check(cardinality(photo_urls) between 1 and 6 and array_position(photo_urls,null) is null),
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.catalogue_entry_gallery enable row level security;
revoke all on table public.catalogue_entry_gallery from public,anon,authenticated,service_role;
grant select on table public.catalogue_entry_gallery to anon,authenticated,service_role;
create policy gaur_gallery_public on public.catalogue_entry_gallery for select to anon,authenticated using (
 exists(select 1 from public.catalogue_entries e where e.id=entry_id and e.status='published')
);
create policy gaur_gallery_admin on public.catalogue_entry_gallery for select to authenticated using ((select gaur_security.is_admin()));

-- Server-only atomic compare-and-set; a failed or stale edit leaves all existing
-- photo references untouched. Re-check the real session immediately before the write.
create function public.gaur_save_catalogue_gallery(
 p_session_id uuid,p_user_id uuid,p_email text,p_entry_id uuid,
 p_expected_cover text,p_expected_urls text[],p_photo_urls text[]
) returns boolean language plpgsql security definer set search_path='' as $$
declare current_cover text; current_urls text[]; candidate text; object_path text; active_session uuid;
begin
 select s.session_id into active_session from public.admin_login_sessions s
 join public.admin_emails a on lower(a.email)=s.email
 join auth.sessions actual on actual.id=s.session_id and actual.user_id=s.user_id
 where s.session_id=p_session_id and s.user_id=p_user_id and s.email=lower(p_email)
 and s.ended_at is null and not exists(select 1 from public.admin_session_revocations r where r.session_id=s.session_id)
 for update of s;
 if not found then raise exception 'Admin session required' using errcode='42501'; end if;
 select image_url into current_cover from public.catalogue_entries where id=p_entry_id for update;
 if not found then raise exception 'Entry not found' using errcode='P0002'; end if;
 select photo_urls into current_urls from public.catalogue_entry_gallery where entry_id=p_entry_id;
 current_urls:=coalesce(current_urls,'{}'::text[]);
 if p_photo_urls is null or coalesce(cardinality(p_photo_urls),0) not between 1 and 6 or array_position(p_photo_urls,null) is not null
 or (select count(distinct value) from unnest(p_photo_urls) value)<>cardinality(p_photo_urls) then raise exception 'Invalid photo list' using errcode='22023'; end if;
 -- Idempotent after a lost response; otherwise reject a concurrent edit.
 if current_cover is not distinct from p_photo_urls[1] and current_urls=p_photo_urls then return true; end if;
 if current_cover is distinct from p_expected_cover or current_urls is distinct from p_expected_urls then return false; end if;
 foreach candidate in array p_photo_urls loop
   if char_length(candidate)>2048 or btrim(candidate)='' then raise exception 'Invalid photo URL' using errcode='22023'; end if;
   -- Preserve original legacy references even if their naming scheme differs.
   if candidate is not distinct from current_cover or candidate=any(current_urls) then continue; end if;
   object_path:= 'catalogue/'||p_entry_id::text||'/gallery/'||split_part(candidate,'/',-1);
   if candidate !~ ('^https?://[^/?#]+/storage/v1/object/public/catalogue-images/catalogue/'||p_entry_id::text||'/gallery/[0-9a-f]{64}\.jpg$')
     or not exists(select 1 from storage.objects o where o.bucket_id='catalogue-images' and o.name=object_path)
   then raise exception 'Photo does not belong to this entry' using errcode='22023'; end if;
 end loop;
 insert into public.catalogue_entry_gallery(entry_id,photo_urls) values(p_entry_id,p_photo_urls)
 on conflict(entry_id) do update set photo_urls=excluded.photo_urls,updated_at=clock_timestamp();
 update public.catalogue_entries set image_url=p_photo_urls[1],updated_at=clock_timestamp() where id=p_entry_id;
 return true;
end $$;
revoke all on function public.gaur_save_catalogue_gallery(uuid,uuid,text,uuid,text,text[],text[]) from public,anon,authenticated;
grant execute on function public.gaur_save_catalogue_gallery(uuid,uuid,text,uuid,text,text[],text[]) to service_role;
commit;
