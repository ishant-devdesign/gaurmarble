import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const modulePath=process.env.GAUR_PGLITE_MODULE;
test("mail settings: direct writes denied, verified owner RPC rechecks session and requires fresh credentials atomically",{skip:!modulePath},async()=>{
 const {PGlite}=await import(modulePath),db=new PGlite();
 const owner="00000000-0000-0000-0000-000000000001",admin="00000000-0000-0000-0000-000000000002",ownerSession="00000000-0000-0000-0000-000000000003",adminSession="00000000-0000-0000-0000-000000000004",id="00000000-0000-0000-0000-000000000005";
 const q=async(s,p=[])=> (await db.query(s,p)).rows;
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 grant usage on schema public,auth to anon,authenticated,service_role;
 create table public.admin_emails(email text primary key);create table public.admin_owners(email text primary key);
 create table public.admin_login_sessions(session_id uuid primary key,user_id uuid,email text,ended_at timestamptz);
 create table public.admin_session_revocations(session_id uuid primary key);
 create table auth.sessions(id uuid primary key,user_id uuid);
 create table public.system_settings(id uuid primary key,system_email text,email_app_password text,smtp_host text,smtp_port integer,smtp_secure boolean,from_name text,reply_to text,created_at timestamptz default now(),updated_at timestamptz default now());
 alter table public.system_settings enable row level security;
 create policy gaur_settings_admin_read on public.system_settings for select to authenticated using(true);
 create policy gaur_settings_admin_update on public.system_settings for update to authenticated using(true) with check(true);
 grant select(id,system_email,smtp_host,smtp_port,smtp_secure,from_name,reply_to,created_at,updated_at),update on public.system_settings to authenticated;
 grant select on public.system_settings to service_role;
 insert into public.admin_emails values('owner@example.invalid'),('admin@example.invalid');
 insert into public.admin_owners values('owner@example.invalid');
 insert into public.admin_login_sessions values('${ownerSession}','${owner}','owner@example.invalid',null),('${adminSession}','${admin}','admin@example.invalid',null);
 insert into auth.sessions values('${ownerSession}','${owner}'),('${adminSession}','${admin}');
 insert into public.system_settings values('${id}','owner@gmail.com','fixture-secret','smtp.gmail.com',587,false,'Fixture',null,now(),now());`);
 await db.exec(await readFile(new URL("../supabase/migrations-review/13_mail_settings_hardening.sql",import.meta.url),"utf8"));
 const read=async()=> (await q("select system_email,email_app_password,smtp_host,smtp_port,smtp_secure,from_name,reply_to from public.system_settings"))[0];
 const args=[ownerSession,owner,"owner@example.invalid",id,"owner@gmail.com","smtp.gmail.com",587,false,"Edited",null,null];
 const call=async p=> (await q("select public.gaur_update_mail_settings($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as saved",p))[0].saved;
 await db.exec("set role authenticated");
 await assert.rejects(q("update public.system_settings set smtp_host='attacker.invalid'"),/permission denied/i);
 await assert.rejects(q("select email_app_password from public.system_settings"),/permission denied/i);
 await assert.rejects(call(args),/permission denied/i);
 await db.exec("reset role;set role service_role");
 assert.equal((await read()).email_app_password,"fixture-secret");
 await assert.rejects(call([adminSession,admin,"admin@example.invalid",...args.slice(3)]),/Owner access required/i);
 for(const edits of [{5:"attacker.invalid",10:"new"},{6:25},{7:true},{9:"attacker@example.invalid,other@example.invalid"},{4:"different@gmail.com"},{5:"smtp.zoho.in"}]){
  const next=[...args];for(const [i,v] of Object.entries(edits))next[Number(i)]=v;await assert.rejects(call(next),/Invalid SMTP settings|Fresh app password/i);
 }
 assert.equal((await read()).smtp_host,"smtp.gmail.com");assert.equal((await read()).email_app_password,"fixture-secret");
 assert.equal(await call(args),true);assert.equal((await read()).from_name,"Edited");assert.equal((await read()).email_app_password,"fixture-secret");
 const changed=[...args];changed[4]="other@example.invalid";changed[5]="smtp.zoho.in";changed[10]="new-fixture-secret";
 assert.equal(await call(changed),true);assert.equal((await read()).email_app_password,"new-fixture-secret");assert.equal((await read()).smtp_host,"smtp.zoho.in");
 await db.exec("reset role");await q("insert into public.admin_session_revocations values($1)",[ownerSession]);await db.exec("set role service_role");
 await assert.rejects(call(changed),/Owner access required/i);
 }finally{await db.close()}
});
