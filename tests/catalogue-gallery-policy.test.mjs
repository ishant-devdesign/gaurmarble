import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const modulePath=process.env.GAUR_PGLITE_MODULE;
const sql=name=>readFile(new URL(`../supabase/migrations-review/${name}`,import.meta.url),'utf8');
const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
test('actual additive gallery migration retains legacy, hides drafts, validates ownership, denies direct writes and stale/revoked sessions',{skip:!modulePath},async()=>{
 const {PGlite}=await import(modulePath);const db=new PGlite();
 const admin=id(1),outsider=id(2),session=id(11),otherSession=id(12),published=id(21),draft=id(22);
 const existing='https://legacy.invalid/stone.jpg',path=(entry,hash)=>`catalogue/${entry}/gallery/${hash.repeat(64)}.jpg`,url=(entry,hash)=>'https://fixture.supabase.co/storage/v1/object/public/catalogue-images/'+path(entry,hash);
 const a=url(published,'a'),b=url(published,'b'),d=url(draft,'c');
 const q=async(text,params=[]) => (await db.query(text,params)).rows;
 async function identity(role,sub='',email='',sid=''){
  await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[sub,JSON.stringify({email,session_id:sid})]);await db.exec('set role '+role);
 }
 async function save(entry,cover,expected,photos,sid=session,actor=admin,email='admin@example.invalid'){
  return (await q('select public.gaur_save_catalogue_gallery($1,$2,$3,$4,$5,$6::text[],$7::text[]) as saved',[sid,actor,email,entry,cover,expected,photos]))[0].saved;
 }
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  create schema auth;create schema gaur_security;create schema storage;
  grant usage on schema public,auth,gaur_security,storage to anon,authenticated,service_role;
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
  create table auth.users(id uuid primary key);create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),created_at timestamptz not null default now());
  create table public.admin_emails(id uuid default gen_random_uuid(),email text unique not null);alter table public.admin_emails enable row level security;grant select on public.admin_emails to authenticated;
  insert into auth.users values('${admin}'),('${outsider}');insert into auth.sessions(id,user_id) values('${session}','${admin}'),('${otherSession}','${outsider}');insert into public.admin_emails(email) values('admin@example.invalid');
  create function gaur_security.is_admin() returns boolean language sql stable as $$select false$$;
  create table public.catalogue_entries(id uuid primary key,status text not null,image_url text,updated_at timestamptz not null default now());
  insert into public.catalogue_entries(id,status,image_url) values('${published}','published','${existing}'),('${draft}','draft',null);
  grant select on public.catalogue_entries to anon,authenticated,service_role;
  create table storage.objects(bucket_id text,name text);insert into storage.objects values('catalogue-images','${path(published,'a')}'),('catalogue-images','${path(published,'b')}'),('catalogue-images','${path(draft,'c')}');`);
  await db.exec(await sql('05_admin_sessions_additive.sql'));await db.exec(await sql('06_session_policy_activation.sql'));await db.exec(await sql('14_catalogue_gallery.sql'));
  assert.deepEqual(await q('select image_url from public.catalogue_entries where id=$1',[published]),[{image_url:existing}]);
  await identity('service_role');
  assert.equal((await q("select public.gaur_record_admin_session($1,$2,$3,'Computer','Chrome','Windows',null,null,null,null) as active",[session,admin,'admin@example.invalid']))[0].active,true);
  await assert.rejects(save(published,existing,[],[d]),/does not belong/);
  await assert.rejects(save(published,existing,[],[url(published,'e')]),/does not belong/);
  await assert.rejects(save(published,existing,[],[a,a]),/Invalid photo/);
  assert.equal(await save(published,existing,[],[b,existing,a]),true);
  assert.equal(await save(published,existing,[],[b,existing,a]),true,'lost response replay is idempotent');
  assert.equal(await save(published,existing,[],[a,b]),false,'stale revision is rejected');
  assert.equal(await save(draft,null,[],[d]),true);
  await assert.rejects(q('update public.catalogue_entry_gallery set photo_urls=$1::text[]',[[a]]),/permission denied/);
  await identity('anon'); assert.deepEqual(await q('select entry_id,photo_urls from public.catalogue_entry_gallery'),[{entry_id:published,photo_urls:[b,existing,a]}]);
  await assert.rejects(save(published,b,[b,existing,a],[a]),/permission denied/);
  await identity('authenticated',outsider,'outsider@example.invalid',otherSession);assert.equal((await q('select * from public.catalogue_entry_gallery')).length,1);
  await identity('authenticated',admin,'admin@example.invalid',session);assert.equal((await q('select * from public.catalogue_entry_gallery')).length,2);
  await assert.rejects(q('update public.catalogue_entry_gallery set photo_urls=$1::text[]',[[a]]),/permission denied/);
  await identity('service_role');assert.equal(await save(published,b,[b,existing,a],[a,existing]),true);
  assert.deepEqual(await q('select image_url from public.catalogue_entries where id=$1',[published]),[{image_url:a}]);
  assert.equal((await q('select public.gaur_end_admin_session($1,$2,$1,true) as ended',[session,admin]))[0].ended,true);
  await assert.rejects(save(published,a,[a,existing],[existing,a]),/Admin session required/);
  await identity('authenticated',admin,'admin@example.invalid',session);assert.equal((await q('select * from public.catalogue_entry_gallery')).length,1,'revoked admin cannot view draft');
  await identity('service_role');assert.equal((await q('select count(*)::int as n from public.catalogue_entry_gallery'))[0].n,2);
  await db.exec('reset role');assert.equal((await q('select count(*)::int as n from storage.objects'))[0].n,3,'no physical deletion');
 }finally{await db.close();}
});
