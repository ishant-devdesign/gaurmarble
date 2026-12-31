-- Additive guide CMS. Review/apply after session migration 05+06, before guide seed 10.
-- No storage/public bucket mutation, no changes to existing tables or policies.
begin;
set local lock_timeout='5s';
do $$
begin
  if to_regclass('public.admin_login_sessions') is null
    or to_regclass('public.admin_session_revocations') is null
    or to_regprocedure('gaur_security.is_admin()') is null
    or to_regclass('auth.sessions') is null
  then raise exception 'Verified admin session migrations 05 and 06 required'; end if;
end $$;

create table public.guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 1 and 100 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(btrim(title)) between 1 and 140),
  excerpt text not null default '' check (char_length(excerpt) <= 320),
  category text not null default '' check (char_length(category) <= 80),
  blocks jsonb not null default '[]'::jsonb check (
    jsonb_typeof(blocks)='array' and jsonb_array_length(blocks)<=100 and octet_length(blocks::text)<=524288
    and not jsonb_path_exists(blocks, '$[*] ? (!exists(@.type) || !(@.type == "heading" || @.type == "paragraph" || @.type == "list" || @.type == "checklist" || @.type == "callout" || @.type == "quote" || @.type == "divider" || @.type == "table" || @.type == "accordion" || @.type == "two-columns" || @.type == "image" || @.type == "gallery" || @.type == "link" || @.type == "metric" || @.type == "timeline" || @.type == "stepper" || @.type == "video"))')
  ),
  cover jsonb check (cover is null or (jsonb_typeof(cover)='object' and octet_length(cover::text)<=4096)),
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources)='array' and jsonb_array_length(sources)<=20 and octet_length(sources::text)<=50000),
  related_slugs text[] not null default '{}'::text[] check (cardinality(related_slugs)<=12 and octet_length(related_slugs::text)<=1500),
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guides_publication_complete check (
    status='draft' or (published_at is not null and char_length(btrim(excerpt))>0 and char_length(btrim(category))>0 and jsonb_array_length(blocks)>0)
  )
);
create index guides_published_order_idx on public.guides(published_at desc,id desc) where status='published';
create index guides_admin_order_idx on public.guides(updated_at desc,id desc);
alter table public.guides enable row level security;
-- Even verified admins cannot bypass editor validation with direct table writes.
-- The only application write entry point is the guarded service-role RPC below.
revoke all on table public.guides from public, anon, authenticated, service_role;
grant select (id,slug,title,excerpt,category,blocks,cover,sources,related_slugs,status,published_at,updated_at) on public.guides to anon, authenticated;
create policy gaur_guides_published on public.guides for select to anon,authenticated using (status='published');
create policy gaur_guides_admin on public.guides for select to authenticated using ((select gaur_security.is_admin()));

create or replace function public.gaur_save_guide(
  p_session_id uuid, p_user_id uuid, p_email text,
  p_id uuid, p_expected_updated_at timestamptz, p_document jsonb
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result public.guides%rowtype; current_record public.guides%rowtype; related text[];
declare permitted_session uuid;
begin
  -- Recheck the same signed session that the server verified. Lock its row
  -- so successful saves are ordered before a concurrent committed revocation.
  select s.session_id into permitted_session
    from public.admin_login_sessions s
    join public.admin_emails a on lower(a.email)=s.email
    join auth.sessions actual on actual.id=s.session_id and actual.user_id=s.user_id
    where s.session_id=p_session_id and s.user_id=p_user_id
      and s.email=lower(p_email) and s.ended_at is null
      and not exists(select 1 from public.admin_session_revocations r where r.session_id=s.session_id)
    for update of s;
  if not found then raise exception 'Session ended or access not authorized' using errcode='42501'; end if;
  if jsonb_typeof(p_document) is distinct from 'object' or octet_length(p_document::text)>600000
    or jsonb_typeof(p_document->'relatedSlugs') is distinct from 'array'
  then raise exception 'Invalid guide document' using errcode='22023'; end if;
  select coalesce(array_agg(value),'{}'::text[]) into related from jsonb_array_elements_text(p_document->'relatedSlugs') as value;
  if p_id is null then
    if p_expected_updated_at is not null then raise exception 'Invalid guide revision' using errcode='22023'; end if;
    insert into public.guides(slug,title,excerpt,category,blocks,cover,sources,related_slugs,status,published_at)
      values(p_document->>'slug',p_document->>'title',p_document->>'excerpt',p_document->>'category',p_document->'blocks',
        nullif(p_document->'cover','null'::jsonb),p_document->'sources',related,p_document->>'status',
        case when p_document->>'status'='published' then clock_timestamp() else null end)
      returning * into result;
  else
    if p_expected_updated_at is null then raise exception 'Invalid guide revision' using errcode='22023'; end if;
    select * into current_record from public.guides where id=p_id and updated_at=p_expected_updated_at for update;
    if not found then return null; end if;
    -- A previously published URL is permanent even while the article is a draft.
    if current_record.published_at is not null and current_record.slug is distinct from (p_document->>'slug')
    then raise exception 'A previously published slug cannot be changed' using errcode='22023'; end if;
    update public.guides set slug=p_document->>'slug',title=p_document->>'title',excerpt=p_document->>'excerpt',
      category=p_document->>'category',blocks=p_document->'blocks',cover=nullif(p_document->'cover','null'::jsonb),
      sources=p_document->'sources',related_slugs=related,status=p_document->>'status',
      published_at=coalesce(current_record.published_at, case when p_document->>'status'='published' then clock_timestamp() else null end),
      updated_at=clock_timestamp()
      where id=p_id and updated_at=p_expected_updated_at returning * into result;
    if not found then return null; end if;
  end if;
  return jsonb_build_object('id',result.id,'slug',result.slug,'title',result.title,'excerpt',result.excerpt,
    'category',result.category,'blocks',result.blocks,'cover',result.cover,'sources',result.sources,'related_slugs',result.related_slugs,
    'status',result.status,'published_at',result.published_at,'updated_at',result.updated_at);
end $$;
revoke all on function public.gaur_save_guide(uuid,uuid,text,uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.gaur_save_guide(uuid,uuid,text,uuid,timestamptz,jsonb) to service_role;
commit;
