-- Additive. Apply after the guide schema, before deployment of the upload route.
-- Explicit consent is needed in the editor: any object link is public before guide publication.
-- No legacy object or bucket is modified or deleted. Existing catalogue policy remains unchanged.
begin;
set local lock_timeout = '5s';
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guide-images', 'guide-images', true, 2097152, array['image/webp']::text[])
on conflict (id) do nothing;

-- A collision with a separately configured bucket must halt instead of publishing it or changing restrictions silently.
do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id='guide-images' and name='guide-images' and public
      and file_size_limit=2097152 and allowed_mime_types=array['image/webp']::text[]
  ) then
    raise exception 'Existing guide-images bucket configuration differs; review manually';
  end if;
end
$$;

-- Public object GET is supported by public Storage buckets and does not require object-list SELECT.
-- Explicit RESTRICTIVE guards also prevent access if a future broad permissive client policy is added.
-- service_role bypasses RLS; application writes remain guarded server-side.
drop policy if exists gaur_guide_images_no_direct_client on storage.objects;
create policy gaur_guide_images_no_direct_client on storage.objects
as restrictive for all to anon, authenticated
using (bucket_id <> 'guide-images') with check (bucket_id <> 'guide-images');
commit;
