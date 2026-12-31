import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createECDH,randomBytes} from "node:crypto";
import {parsePushRegistration,inquiryPushPayload} from "../lib/push/subscription.ts";
const key=createECDH("prime256v1");key.generateKeys();
const keys={p256dh:key.getPublicKey().toString("base64url"),auth:randomBytes(16).toString("base64url")};
const sub={endpoint:"https://fcm.googleapis.com/fcm/send/example",keys};
test("only trusted HTTPS push providers; no arbitrary URL or wrong key",()=>{
 assert.deepEqual(parsePushRegistration(sub),sub);
 for(const endpoint of ["http://fcm.googleapis.com/fcm/send/example","https://fcm.googleapis.com.evil.example/foo","https://127.0.0.1/foo","https://fcm.googleapis.com:444/foo","https://fcm.googleapis.com@evil.example/foo","https://fcm.googleapis.com/foo?redirect=secret"])assert.equal(parsePushRegistration({...sub,endpoint}),null);
 assert.equal(parsePushRegistration({...sub,keys:{...keys,auth:"123"}}),null);
});
test("no customer data in lock screen payload",()=>assert.deepEqual(JSON.parse(inquiryPushPayload("id")),{title:"Gaur Marble & Granite",body:"New website inquiry. Tap to open.",requestId:"id"}));
test("inquiry route starts only free app push after successful safe storage",async()=>{
 const source=await readFile(new URL("../app/api/contact/route.ts",import.meta.url),"utf8");
 assert.ok(source.indexOf("const pushAlert=notifyInquiryPush")>source.indexOf("if (insertError)"));
 assert.ok(source.indexOf("await pushAlert;")>source.indexOf("notificationStatus = result.notification_status"));
 assert.ok(!source.includes("notifyStoredInquiryByWhatsApp"));
});
test("push migration: service only, active opt-ins, replay and revocation", {skip:!process.env.GAUR_PGLITE_MODULE},async()=>{
 const {PGlite}=await import(process.env.GAUR_PGLITE_MODULE);const db=new PGlite();
 const id=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;grant usage on schema public,auth to anon,authenticated,service_role;
 create table auth.sessions(id uuid primary key,user_id uuid);create table public.admin_emails(email text unique);
 create table public.admin_login_sessions(session_id uuid primary key,user_id uuid,email text,ended_at timestamptz);
 create table public.admin_session_revocations(session_id uuid primary key);
 create table public.contact_messages(request_id uuid unique);
 insert into auth.sessions values('${id(1)}','${id(2)}'),('${id(3)}','${id(4)}');
 insert into admin_emails values('a@example.invalid'),('b@example.invalid');
 insert into admin_login_sessions values('${id(1)}','${id(2)}','a@example.invalid',null),('${id(3)}','${id(4)}','b@example.invalid',null);
 insert into contact_messages values('${id(5)}'),('${id(6)}'),('${id(7)}');`);
 await db.exec(await readFile(new URL("../supabase/migrations-review/17_free_inquiry_push.sql",import.meta.url),"utf8"));
 await db.exec("set role authenticated");
 await assert.rejects(db.query("select * from admin_push_keys"),/permission denied/i);
 await assert.rejects(db.query("select * from gaur_claim_push_alert($1)",[id(5)]),/permission denied/i);
 await db.exec("reset role;set role service_role");
 const claim=async n=>(await db.query("select * from gaur_claim_push_alert($1)",[id(n)])).rows;
 assert.equal((await claim(5)).length,0);
 await db.query("insert into admin_push_subscriptions(session_id,endpoint,p256dh,auth) values($1,$2,$3,$4),($5,$6,$3,$4)",[id(1),sub.endpoint,keys.p256dh,keys.auth,id(3),sub.endpoint+"2"]);
 assert.equal((await claim(5)).length,2);assert.equal((await claim(5)).length,0);
 await db.exec("reset role");await db.query("insert into admin_session_revocations values($1)",[id(1)]);
 await db.exec("set role service_role");assert.deepEqual((await claim(6)).map(x=>x.session_id),[id(3)]);
 await db.exec("reset role");await db.query("update admin_login_sessions set ended_at=now() where session_id=$1",[id(3)]);await db.exec("set role service_role");
 assert.equal((await claim(7)).length,0);
 }finally{await db.close();}
});
test("service worker shows generic alert and opens exact authorized route on tap",async()=>{
 const vm=await import("node:vm");
 const handlers={};const shown=[];const opened=[];
 const self={addEventListener:(name,handler)=>handlers[name]=handler,registration:{showNotification:async(...args)=>shown.push(args)},clients:{matchAll:async()=>[],openWindow:async path=>opened.push(path)},location:{origin:"https://gaurmarble.com"}};
 vm.runInNewContext(await readFile(new URL("../public/admin/sw.js",import.meta.url),"utf8"),{self,URL,encodeURIComponent});
 const id="550e8400-e29b-41d4-a716-446655440000";
 let pending;
 handlers.push({data:{json:()=>({requestId:id,name:"Private Customer"})},waitUntil:p=>pending=p});
 await pending;assert.equal(shown.length,1);assert.equal(shown[0][1].body,"New website inquiry. Tap to open.");
 assert.ok(!JSON.stringify(shown).includes("Private Customer"));
 handlers.notificationclick({notification:{data:{requestId:id},close(){}},waitUntil:p=>pending=p});
 await pending;assert.deepEqual(opened,["/admin/messages?inquiry="+id]);
 handlers.notificationclick({notification:{data:{requestId:"https://evil.example"},close(){}},waitUntil:p=>pending=p});
 await pending;assert.equal(opened.at(-1),"/admin/messages");
});
test("Web Push library produces encrypted VAPID-authorized request without sending",async()=>{
 const {default:webpush}=await import("web-push");
 const vapid=webpush.generateVAPIDKeys();
 const payload=inquiryPushPayload("550e8400-e29b-41d4-a716-446655440000");
 const details=webpush.generateRequestDetails(sub,payload,{TTL:3600,urgency:"normal",vapidDetails:{subject:"mailto:marblegaur@gmail.com",...vapid}});
 assert.equal(details.endpoint,sub.endpoint);assert.equal(details.method,"POST");
 assert.equal(details.headers["Content-Encoding"],"aes128gcm");assert.match(details.headers.Authorization,/^vapid /i);
 assert.ok(Buffer.isBuffer(details.body));assert.ok(!details.body.includes(Buffer.from(payload)));
});
