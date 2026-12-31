import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inquiryShareText } from "../lib/inquiry/whatsapp-share.ts";
import { getWhatsAppAlertConfig, inquiryAlertTemplateValues, INQUIRY_ALERT_TEMPLATE_BODY, notifyStoredInquiryByWhatsApp, sendWhatsAppTemplate } from "../lib/whatsapp/inquiry-alert.ts";
const requestId="00000000-0000-0000-0000-000000000031";
const fixture={name:"Fixture User",email:"fixture@example.invalid",phone:"+12025550199",message:"Please quote two slabs.\nThanks!",quote_items:[{id:"00000000-0000-0000-0000-000000000032",name:"Fixture Granite",serial_number:"T-01",quantity:"2 slabs",notes:"Matte"}]};
const env={GAUR_WHATSAPP_ALERT_ENABLED:"true",GAUR_WHATSAPP_RECIPIENT_VERIFIED:"true",GAUR_WHATSAPP_TEMPLATE_APPROVED:"true",GAUR_WHATSAPP_ALERT_RECIPIENT:"+12025550123",GAUR_WHATSAPP_PHONE_NUMBER_ID:"123456789012345",GAUR_WHATSAPP_ACCESS_TOKEN:"fake-token-for-local-test-only",GAUR_WHATSAPP_GRAPH_VERSION:"v99.0",GAUR_WHATSAPP_TEMPLATE_NAME:"fixture_inquiry",GAUR_WHATSAPP_TEMPLATE_LANGUAGE:"en_US"};
const configuration=getWhatsAppAlertConfig(env);

function mockLedger(){
  const claims=new Set(),finishes=[];let claimCalls=0;
  return {claims,finishes,get claimCalls(){return claimCalls;},claim:async(id,skip)=>{claimCalls++;if(claims.has(id))return "duplicate";claims.add(id);return skip?"skipped":"claimed";},finish:async(id,status)=>{finishes.push([id,status]);return true;}};
}
test("automatic alerts disabled unless explicitly enabled, approved template and verified fixed E.164 recipient",()=>{
  assert.equal(getWhatsAppAlertConfig({}).state,"disabled");
  assert.equal(getWhatsAppAlertConfig({...env,GAUR_WHATSAPP_ALERT_ENABLED:"TRUE"}).state,"disabled");
  assert.equal(configuration.state,"ready");
  for(const [key,value] of Object.entries({GAUR_WHATSAPP_RECIPIENT_VERIFIED:"false",GAUR_WHATSAPP_TEMPLATE_APPROVED:"",GAUR_WHATSAPP_ALERT_RECIPIENT:"12025550123",GAUR_WHATSAPP_PHONE_NUMBER_ID:"../evil",GAUR_WHATSAPP_ACCESS_TOKEN:"bad\r\nheader",GAUR_WHATSAPP_GRAPH_VERSION:"v99.0/other",GAUR_WHATSAPP_TEMPLATE_NAME:"BAD NAME",GAUR_WHATSAPP_TEMPLATE_LANGUAGE:"en-US"})){
    assert.equal(getWhatsAppAlertConfig({...env,[key]:value}).state,"invalid",key);
  }
  assert.equal(getWhatsAppAlertConfig({...env,GAUR_WHATSAPP_ALERT_RECIPIENT:"+0123"}).state,"invalid");
});
test("manual draft unchanged; approved template has the same five bounded fields and admin link",()=>{
  const values=inquiryAlertTemplateValues(fixture);
  assert.deepEqual(values,[fixture.name,fixture.email,fixture.phone,"1. Fixture Granite (#T-01) — Quantity/size: 2 slabs — Notes: Matte","Please quote two slabs. Thanks!"]);
  const draft=inquiryShareText(fixture);
  for(const value of [fixture.name,fixture.email,fixture.phone,"Fixture Granite (#T-01)",fixture.message])assert.ok(draft.includes(value));
  assert.deepEqual(inquiryAlertTemplateValues({...fixture,phone:"",quote_items:[],message:""}).slice(2),["Not provided","None selected","No project notes"]);
  const long=inquiryAlertTemplateValues({...fixture,name:"🌈".repeat(90),email:"a".repeat(254),phone:"1".repeat(40),message:"X\u202e\n \t ".repeat(600),quote_items:Array.from({length:20},()=>({...fixture.quote_items[0],notes:"X".repeat(300)}))});
  const full=INQUIRY_ALERT_TEMPLATE_BODY.replace(/\{\{([1-5])\}\}/g,(_,n)=>long[Number(n)-1]);
  assert.ok(full.length<=1024,`${full.length} chars`);
  for(const value of long){assert.ok(!/[\r\n\t\u202e]/.test(value));assert.ok(!/[\uD800-\uDBFF]$/.test(value));}
  assert.ok(full.includes("https://gaurmarble.com/admin/messages"));
});
test("mock transport sends one approved template only to fixed staff number, never customer's phone",async()=>{
  let calls=0;
  const result=await sendWhatsAppTemplate(configuration.config,fixture,async(url,init)=>{
    calls++;
    assert.equal(url,"https://graph.facebook.com/v99.0/123456789012345/messages");
    assert.equal(init.headers.Authorization,"Bearer fake-token-for-local-test-only");
    assert.equal(init.method,"POST"); assert.equal(init.redirect,"error");assert.equal(init.cache,"no-store");assert.ok(init.signal instanceof AbortSignal);
    const payload=JSON.parse(init.body);
    assert.deepEqual(payload,{messaging_product:"whatsapp",recipient_type:"individual",to:"12025550123",type:"template",template:{name:"fixture_inquiry",language:{code:"en_US"},components:[{type:"body",parameters:inquiryAlertTemplateValues(fixture).map(text=>({type:"text",text}))}]}});
    return Response.json({messages:[{id:"wamid.fixture_id="}]});
  });
  assert.equal(calls,1);assert.equal(result,"accepted");
  assert.equal(await sendWhatsAppTemplate({...configuration.config,phoneNumberId:"../../evil"},fixture,async()=>{throw Error("must not call");}),"failed");
});
test("provider rejections, ambiguous network/5xx and malformed responses never claim delivery or retry",async()=>{
  for(const [make,expected] of [[()=>new Response("ignored",{status:400}),"failed"],[()=>new Response("ignored",{status:429}),"failed"],[()=>new Response("ignored",{status:408}),"unknown"],[()=>new Response("ignored",{status:503}),"unknown"],[()=>Response.json({messages:[]}),"unknown"],[()=>new Response("x".repeat(9000)),"unknown"],[()=>{throw Error("timeout; secret should not escape");},"unknown"]]){
    let calls=0;
    const result=await sendWhatsAppTemplate(configuration.config,fixture,async()=>{calls++;return make();});
    assert.equal(result,expected);assert.equal(calls,1);
  }
});
test("disabled is inert, invalid configuration recorded as skipped, quota/unknown claim prevents network",async()=>{
  const ledger=mockLedger();let sends=0;const send=async()=>{sends++;return "accepted";};
  assert.equal(await notifyStoredInquiryByWhatsApp({requestId,inquiry:fixture,configuration:{state:"disabled"},ledger,send}),"skipped");
  assert.equal(ledger.claimCalls,0);
  assert.equal(await notifyStoredInquiryByWhatsApp({requestId,inquiry:fixture,configuration:{state:"invalid"},ledger,send}),"skipped");
  assert.equal(ledger.claimCalls,1);assert.equal(ledger.finishes.length,0);assert.equal(sends,0);
  const caps={claim:async()=>"skipped",finish:async()=>{throw Error("never finish skipped");}};
  assert.equal(await notifyStoredInquiryByWhatsApp({requestId,inquiry:fixture,configuration,ledger:caps,send}),"skipped");
  const unavailable={...caps,claim:async()=>{throw Error("unknown reservation outcome");}};
  assert.equal(await notifyStoredInquiryByWhatsApp({requestId,inquiry:fixture,configuration,ledger:unavailable,send}),"skipped");
  assert.equal(sends,0);
});
test("durable claim allows exactly one attempt; even a lost status update or provider timeout is never retried",async()=>{
  const ledger=mockLedger();let calls=0;
  const options={requestId,inquiry:fixture,configuration,ledger,send:async()=>{calls++;throw Error("uncertain");}};
  assert.deepEqual((await Promise.all([notifyStoredInquiryByWhatsApp(options),notifyStoredInquiryByWhatsApp(options)])).sort(),["skipped","unknown"]);
  assert.equal(calls,1);assert.deepEqual(ledger.finishes,[[requestId,"unknown"]]);
  assert.equal(await notifyStoredInquiryByWhatsApp(options),"skipped");assert.equal(calls,1);
  const lost=mockLedger();lost.finish=async()=>{throw Error("DB response lost");};
  assert.equal(await notifyStoredInquiryByWhatsApp({...options,ledger:lost,send:async()=>"accepted"}),"accepted");
  assert.equal(await notifyStoredInquiryByWhatsApp({...options,ledger:lost,send:async()=>{throw Error("already sent");}}),"skipped");
});
test("API invokes WhatsApp only after committed contact insertion, and retries return before it",async()=>{
  const source=await readFile(new URL("../app/api/contact/route.ts",import.meta.url),"utf8");
  const start=source.indexOf("const whatsappAlert=notifyStoredInquiryByWhatsApp(");
  assert.ok(start>source.indexOf("if (insertError)"));
  assert.ok(start>source.indexOf("duplicate: true"));
  assert.ok(source.indexOf("await whatsappAlert;")>source.indexOf("notificationStatus = result.notification_status"));
});

// Local disposable PostgreSQL only; this is never a production connection.
test("PostgreSQL private ledger checks stored inquiry, budget, idempotent finalization and client grants",{skip:!process.env.GAUR_PGLITE_MODULE},async()=>{
  const {PGlite}=await import(process.env.GAUR_PGLITE_MODULE);
  const db=new PGlite();
  const ids=Array.from({length:12},(_,i)=>`00000000-0000-0000-0000-${String(i+101).padStart(12,"0")}`);
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; grant usage on schema public to anon,authenticated,service_role; create table public.contact_messages(request_id uuid unique); insert into public.contact_messages values ${ids.map(id=>`('${id}')`).join(",")};`);
    await db.exec(await readFile(new URL("../supabase/migrations-review/15_whatsapp_inquiry_alert.sql",import.meta.url),"utf8"));
    const claim=async(id,skip=false)=>(await db.query("select public.gaur_claim_whatsapp_alert($1,$2) as result",[id,skip])).rows[0].result;
    const finish=async(id,status)=>(await db.query("select public.gaur_finish_whatsapp_alert($1,$2) as result",[id,status])).rows[0].result;
    await db.exec("set role service_role");
    assert.equal(await claim(requestId),"missing");
    assert.equal(await claim(ids[0],true),"skipped");assert.equal(await claim(ids[0]),"duplicate");
    for(const id of ids.slice(1,11))assert.equal(await claim(id),"claimed");
    assert.equal(await claim(ids[11]),"skipped");
    assert.equal(await claim(ids[11]),"duplicate");
    assert.equal((await db.query("select used from public.gaur_whatsapp_alert_quota")).rows[0].used,10);
    assert.equal(await finish(ids[1],"accepted"),true);assert.equal(await finish(ids[1],"failed"),false);
    assert.equal(await finish(ids[2],"unknown"),true);assert.equal(await claim(ids[2]),"duplicate");
    assert.equal(await finish(ids[3],"failed"),true);assert.equal(await finish(ids[11],"accepted"),false);
    assert.equal(await finish(ids[4],"other"),false);
    const counts=(await db.query("select status, count(*)::int as n from public.gaur_whatsapp_alerts group by status order by status")).rows;
    assert.deepEqual(counts,[{status:"accepted",n:1},{status:"claimed",n:7},{status:"failed",n:1},{status:"skipped",n:2},{status:"unknown",n:1}]);
    await assert.rejects(db.query("update public.gaur_whatsapp_alerts set status='failed'"),/permission denied/i);
    for(const role of ["anon","authenticated"]){
      await db.exec(`reset role; set role ${role}`);
      await assert.rejects(claim(ids[1]),/permission denied/i);
      await assert.rejects(finish(ids[1],"accepted"),/permission denied/i);
      await assert.rejects(db.query("select * from public.gaur_whatsapp_alerts"),/permission denied/i);
      await assert.rejects(db.query("select * from public.gaur_whatsapp_alert_quota"),/permission denied/i);
    }
    await db.exec("reset role");
    await db.query("delete from public.contact_messages where request_id=$1",[ids[1]]);
    await db.query("insert into public.contact_messages values($1)",[ids[1]]);
    assert.equal(await claim(ids[1]),"duplicate"); // deleting/recreating inquiry cannot resend
  } finally {await db.close();}
});
