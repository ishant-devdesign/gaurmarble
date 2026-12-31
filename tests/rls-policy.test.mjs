// Optional dependency in a disposable directory (not app dependencies):
// npm install --prefix /tmp/gaur-pglite-test --no-save @electric-sql/pglite
// GAUR_PGLITE_MODULE=/tmp/gaur-pglite-test/node_modules/@electric-sql/pglite/dist/index.js node --test tests/rls-policy.test.mjs
// This executes against in-memory PostgreSQL, never production.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const modulePath=process.env.GAUR_PGLITE_MODULE;
const sql = async name => readFile(new URL(`../supabase/migrations-review/${name}`,import.meta.url),"utf8");
test("actual PostgreSQL RLS/grants, storage and inquiry cutover; safe rollback", { skip: !modulePath }, async () => {
  const { PGlite } = await import(modulePath);
  const db = new PGlite();
  const admin = "00000000-0000-0000-0000-000000000001", outsider = "00000000-0000-0000-0000-000000000002";
  const pub = "00000000-0000-0000-0000-000000000011", draft = "00000000-0000-0000-0000-000000000012";
  const group = "00000000-0000-0000-0000-000000000021", tag = "00000000-0000-0000-0000-000000000022";
  const request = "00000000-0000-0000-0000-000000000031";
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema storage;
      grant usage on schema public,auth,storage to anon,authenticated,service_role;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
      create table public.admin_emails(id uuid primary key default gen_random_uuid(),email text unique not null,created_at timestamptz default now());
      create table public.catalogue_entries(id uuid primary key default gen_random_uuid(),serial_number text unique not null,name text not null,description text,image_url text,created_at timestamptz default now(),updated_at timestamptz default now(),status text not null);
      create table public.contact_messages(id uuid primary key default gen_random_uuid(),name text not null,email text not null,message text not null,phone text,status text not null,deleted_at timestamptz,created_at timestamptz not null default now());
      create table public.system_settings(id uuid primary key default gen_random_uuid(),system_email text,email_app_password text,smtp_host text,smtp_port integer,smtp_secure boolean,from_name text,reply_to text,created_at timestamptz default now(),updated_at timestamptz default now());
      create table public.tag_groups(id uuid primary key default gen_random_uuid(),name text not null,slug text not null,icon text not null,is_system boolean not null,created_at timestamptz default now());
      create table public.tags(id uuid primary key default gen_random_uuid(),group_id uuid not null references public.tag_groups(id),name text not null,slug text not null,created_at timestamptz default now());
      create table public.entry_tags(id uuid primary key default gen_random_uuid(),entry_id uuid not null references public.catalogue_entries(id) on delete cascade,tag_id uuid not null references public.tags(id) on delete cascade,unique(entry_id,tag_id));
      create table storage.buckets(id text primary key,public boolean);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      insert into storage.buckets values('catalogue-images',true);
      alter table storage.objects enable row level security;
      create policy "Authenticated update & delete o2tqax_0" on storage.objects for update to authenticated using(true) with check(true);
      create policy "Authenticated update & delete o2tqax_1" on storage.objects for select to authenticated using(true);
      create policy "Authenticated update & delete o2tqax_2" on storage.objects for delete to authenticated using(true);
      create policy "Authenticated upload o2tqax_0" on storage.objects for insert to authenticated with check(true);
      create policy "Public read o2tqax_0" on storage.objects for select using(true);
      grant all on all tables in schema public,storage to anon,authenticated;
      insert into public.admin_emails(id,email) values('${admin}','admin@example.invalid');
      insert into public.catalogue_entries(id,serial_number,name,status) values('${pub}','p','Published','published'),('${draft}','d','Draft','draft');
      insert into public.tag_groups(id,name,slug,icon,is_system) values('${group}','Color','color','tag',true);
      insert into public.tags(id,group_id,name,slug) values('${tag}','${group}','Green','green');
      insert into public.entry_tags(entry_id,tag_id) values('${pub}','${tag}'),('${draft}','${tag}');
      insert into public.system_settings(system_email,email_app_password) values('team@example.invalid','fake-secret');
      insert into public.contact_messages(name,email,message,status) values('Legacy','legacy@example.invalid','Old','new');
      insert into storage.objects(bucket_id,name) values('catalogue-images','catalogue/example.jpg');
    `);
    await db.exec(await sql("01_inquiry_columns.sql"));
    await db.exec(await sql("02_security_cutover.sql"));
    await db.exec(await sql("08_hide_smtp_password.sql"));
    const q=async text => (await db.query(text)).rows;
    const count=async table => Number((await q(`select count(*) as n from ${table}`))[0].n);
    const identity=async (role,id="",email="") => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[id,JSON.stringify({email})]);
      await db.exec(`set role ${role}`);
    };
    await identity("anon");
    assert.equal(await count("public.catalogue_entries"),1);
    assert.equal(await count("public.entry_tags"),1);
    assert.equal(await count("public.tags"),1);
    await assert.rejects(q("select * from public.system_settings"),/permission denied/i);
    await assert.rejects(q("select * from public.admin_emails"),/permission denied/i);
    await assert.rejects(q("select * from public.contact_messages"),/permission denied/i);
    await assert.rejects(q("truncate public.catalogue_entries"),/permission denied/i);
    await assert.rejects(q("insert into public.catalogue_entries(serial_number,name,status) values('forbidden','x','published')"),/permission denied/i);
    assert.equal(await count("storage.objects"),0);
    await identity("authenticated",outsider,"outsider@example.invalid");
    assert.equal(await count("public.catalogue_entries"),1);
    assert.equal(await count("public.entry_tags"),1);
    assert.equal(await count("public.admin_emails"),0);
    assert.equal(await count("public.system_settings"),0);
    assert.equal(await count("public.contact_messages"),0);
    await assert.rejects(q("insert into public.catalogue_entries(serial_number,name,status) values('forbidden','x','published')"),/row-level security/i);
    await assert.rejects(q("insert into storage.objects(bucket_id,name) values('catalogue-images','catalogue/bad.jpg')"),/row-level security/i);
    await assert.rejects(q("truncate public.contact_messages"),/permission denied/i);
    await identity("authenticated",admin,"admin@example.invalid");
    assert.equal(await count("public.catalogue_entries"),2);
    assert.equal(await count("public.admin_emails"),1);
    assert.equal(await count("public.contact_messages"),1);
    assert.equal(await count("public.system_settings"),1);
    assert.equal((await q("select system_email,smtp_host from public.system_settings")).length,1);
    await assert.rejects(q("select email_app_password from public.system_settings"),/permission denied/i);
    assert.equal(await count("public.entry_tags"),2);
    await q("update public.contact_messages set status='read'");
    await q("update public.system_settings set smtp_host='smtp.example.invalid'");
    await q("insert into storage.objects(bucket_id,name) values('catalogue-images','catalogue/good.jpg')");
    assert.equal(await count("storage.objects"),2);
    await assert.rejects(q("insert into storage.objects(bucket_id,name) values('catalogue-images','outside/bad.jpg')"),/row-level security/i);
    await assert.rejects(q("truncate public.contact_messages"),/permission denied/i);
    await identity("service_role");
    assert.equal((await q("select email_app_password from public.system_settings"))[0].email_app_password,"fake-secret");
    await db.query("insert into public.contact_messages(name,email,message,status,request_id,request_hash,quote_items,notification_status) values('fixture','test@example.invalid','quote','new',$1,'hash','[]','pending')",[request]);
    assert.equal(await count("public.contact_messages"),2);
    await assert.rejects(db.query("insert into public.contact_messages(name,email,message,status,request_id) values('fixture','test@example.invalid','duplicate','new',$1)",[request]),/duplicate key/i);
    await identity("anon");
    await assert.rejects(q("select * from public.contact_messages"),/permission denied/i);
    await db.exec("reset role");
    await db.exec(await sql("03_safe_rollback.sql"));
    await identity("anon"); assert.equal(await count("public.catalogue_entries"),1);
    await assert.rejects(q("select * from public.system_settings"),/permission denied/i);
    await db.exec("reset role");
    assert.equal(await count("public.contact_messages"),2); // no data loss
  } finally { await db.close(); }
});
