-- Optional global daily limit; no photos, user IDs, IPs, or search text retained.
-- Review and apply separately before enabling web lookup.
create table if not exists public.gaur_web_photo_lookup_quota (
  utc_day date primary key,
  used integer not null check (used between 1 and 20)
);
alter table public.gaur_web_photo_lookup_quota enable row level security;
revoke all on public.gaur_web_photo_lookup_quota from public, anon, authenticated;
create or replace function public.gaur_reserve_web_photo_lookup()
returns boolean language plpgsql security definer set search_path = '' as $$
declare reserved integer;
begin
  insert into public.gaur_web_photo_lookup_quota as q (utc_day,used)
  values ((now() at time zone 'UTC')::date,1)
  on conflict (utc_day) do update set used=q.used+1 where q.used<20
  returning used into reserved;
  return reserved is not null;
end;
$$;
revoke all on function public.gaur_reserve_web_photo_lookup() from public, anon, authenticated;
grant execute on function public.gaur_reserve_web_photo_lookup() to service_role;
