// Production Next build; loopback-only synthetic Supabase, virtual WebAuthn
// authenticator (real browser ceremony, not a claim of physical biometrics).
import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
const dbOrigin="http://127.0.0.1:54321",origin="http://localhost:54322";
const uid="550e8400-e29b-41d4-a716-446655440000",sid="550e8400-e29b-41d4-a716-446655440099",inquiry="550e8400-e29b-41d4-a716-446655440001";
const email="device-test@example.invalid",encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const user={id:uid,aud:"authenticated",role:"authenticated",email,created_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{}};
const expiry=Math.floor(Date.now()/1000)+3600;
const token=`${encode({alg:"HS256",typ:"JWT"})}.${encode({sub:uid,email,session_id:sid,role:"authenticated",exp:expiry})}.ZHVtbXk`;
const auth={access_token:token,refresh_token:"fixture-refresh",expires_in:3600,expires_at:expiry,token_type:"bearer",user};
const cookieValue="base64-"+encode(auth);
const blank={enabled:false,dismissed:false,pin_attempts:0,lock_version:0,pin_hash:null,credential_id:null,credential_key:null,credential_counter:0,challenge:null,challenge_kind:null,challenge_expires_at:null,unlock_until:null};
let row=null,active=true;
const locked=()=>!row?.unlock_until||Date.parse(row.unlock_until)<=Date.now();
const until=()=>new Date(Date.now()+120_000).toISOString();
const raw=async req=>{let data="";for await(const x of req)data+=x;return data?JSON.parse(data):{}};
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,dbOrigin),body=await raw(req);
 const send=(data,status=200,headers={})=>{res.writeHead(status,{"Content-Type":"application/json",...headers});res.end(JSON.stringify(data));};
 if(url.pathname==="/auth/v1/user")return send(user);
 if(url.pathname==="/auth/v1/token"||url.pathname==="/auth/v1/verify")return send(auth);
 if(url.pathname==="/rest/v1/rpc/gaur_record_admin_session")return send(active&&body.p_session_id===sid&&body.p_user_id===uid);
 if(url.pathname==="/rest/v1/rpc/gaur_cleanup_admin_sessions")return send(null);
 if(url.pathname==="/rest/v1/tag_groups"||url.pathname==="/rest/v1/tags")return send([]);
 if(url.pathname==="/rest/v1/catalogue_entries"||url.pathname==="/rest/v1/contact_messages")return send([],200,{"Content-Range":"*/0"});
 if(url.pathname==="/rest/v1/admin_device_unlock"){
  if(req.method==="GET")return send(row?[row]:[]);
  if(req.method==="POST"){row={...blank,...body};return send(row);}
  if(req.method==="PATCH"){
   if(!row)return send(null);
   for(const field of ["session_id","device_hash","enabled","lock_version","challenge"]){
    const filter=url.searchParams.get(field);if(filter?.startsWith("eq.")&&String(row[field])!==filter.slice(3))return send(null);
   }
   Object.assign(row,body);return send(row);
  }
 }
 if(url.pathname.startsWith("/rest/v1/rpc/gaur_")&&url.pathname.includes("admin_")){
  if(!row||body.p_session!==sid||body.p_device_hash!==row.device_hash)return send(false);
  if(url.pathname.endsWith("gaur_lock_admin_device")){
   if(!locked()||row.challenge){row.unlock_until=null;row.lock_version++;row.challenge=null;row.challenge_kind=null;row.challenge_expires_at=null;}
   return send(true);
  }
  if(body.p_version!==row.lock_version)return send(false);
  if(url.pathname.endsWith("gaur_reserve_admin_pin")){
   if(!locked()||row.pin_attempts>=5)return send(false);row.pin_attempts++;return send(true);
  }
  if(url.pathname.endsWith("gaur_renew_admin_device")){if(locked())return send(false);row.unlock_until=until();return send(true);}
  if(url.pathname.endsWith("gaur_finish_admin_unlock")){
   if(!locked())return send(false);
   Object.assign(row,{unlock_until:until(),pin_attempts:0,lock_version:row.lock_version+1,challenge:null,challenge_kind:null,challenge_expires_at:null,credential_counter:body.p_counter??row.credential_counter});
   return send(true);
  }
 }
 return send({error:"Unexpected synthetic fixture request",path:url.pathname},404);
});
test("device setup skip, PIN and virtual platform verification through real app routes",{skip:!process.env.GAUR_PLAYWRIGHT_MODULE,timeout:90000},async()=>{
 fixture.listen(54321,"127.0.0.1");await once(fixture,"listening");
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:dbOrigin,NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",ADMIN_DEVICE_UNLOCK_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-background-networking"]});
  for(let i=0;i<100;i++){try{if((await fetch("http://127.0.0.1:54322/admin")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addCookies([{name:"sb-127-auth-token",value:cookieValue,url:origin}]);
  // Intercept destination pages only after server redirect is checked. All auth
  // setup, unlock, WebAuthn and verification requests run real production routes.
  await context.route(`${origin}/admin/inventory`,route=>route.fulfill({status:200,body:"Inventory destination"}));
  const page=await context.newPage();
  const status=async()=>page.evaluate(async()=>{const r=await fetch("/api/admin/device-unlock");return {status:r.status,body:await r.json()}});
  const command=async(action,fields={})=>page.evaluate(async({action,fields})=>{const r=await fetch("/api/admin/device-unlock",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...fields})});return {status:r.status,body:await r.json()}},{action,fields});
  await page.goto(origin+"/admin/device-setup");
  await page.getByRole("button",{name:"Skip for now"}).click();
  await page.waitForURL(origin+"/admin/inventory");
  assert.equal(row.dismissed,true);assert.equal(row.enabled,false);
  assert.equal((await status()).body.locked,false);
  // Settings re-entry API same entry points; fresh verified login to exercise UI.
  row=null;await page.goto(origin+"/admin/device-setup");
  await page.locator("#device-pin").fill("2468");
  await page.locator("#confirm-device-pin").fill("1357");
  await page.getByRole("button",{name:"Use app PIN only"}).click();
  await page.getByRole("alert").getByText("Enter and confirm the same four-digit PIN.").waitFor();
  await page.locator("#confirm-device-pin").fill("2468");
  await page.getByRole("button",{name:"Use app PIN only"}).click();
  await page.waitForURL(origin+"/admin/inventory");
  assert.equal(row.enabled,true);assert.match(row.pin_hash,/^scrypt1:/);assert.ok(!row.pin_hash.includes(":2468:"));
  // Real protected layout: navigating/reloading within a valid lease must
  // not trigger the old pagehide lock. Simulated browser visibility changes
  // exercise the actual client event listeners deterministically.
  await page.goto(origin+"/admin/entry/new");
  await page.locator("#name-input").waitFor({state:"visible"});
  const version=row.lock_version;
  await page.reload();
  await page.locator("#name-input").waitFor({state:"visible"});
  assert.equal(row.lock_version,version,"refresh does not revoke the lease");
  assert.equal((await status()).body.locked,false);
  await page.locator("#name-input").fill("Unsaved synthetic draft");
  const visibility=async hidden=>page.evaluate(value=>{
   Object.defineProperty(document,"hidden",{configurable:true,get:()=>value});
   Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>value?"hidden":"visible"});
   document.dispatchEvent(new Event("visibilitychange"));
  },hidden);
  await visibility(true);
  await page.locator("#name-input").waitFor({state:"hidden"});
  assert.equal(row.lock_version,version,"brief background does not explicitly lock");
  assert.ok(!locked(),"still-valid server lease remains usable");
  await visibility(false);
  await page.locator("#name-input").waitFor({state:"visible"});
  assert.equal(await page.locator("#name-input").inputValue(),"Unsaved synthetic draft");
  // The fixture advances the authoritative server lease rather than waiting
  // two wall-clock minutes; the real server's renewal guard rejects expiry.
  await visibility(true);
  await page.locator("#name-input").waitFor({state:"hidden"});
  row.unlock_until=new Date(Date.now()-1000).toISOString();
  assert.equal((await page.evaluate(async()=>fetch("/api/admin/sessions/current").then(r=>r.status))),423);
  assert.equal((await command("renew")).status,423,"expired lease cannot silently renew");
  await visibility(false);
  await page.locator("#unlock-pin").waitFor({state:"visible"});
  await page.locator("#unlock-pin").fill("2468");
  await page.getByRole("button",{name:"Unlock",exact:true}).click();
  await page.locator("#name-input").waitFor({state:"visible"});
  assert.equal(await page.locator("#name-input").inputValue(),"Unsaved synthetic draft","unlock resumes mounted draft");
  // Real mobile sidebar journey. Remove only the earlier synthetic destination
  // interception, so all three routes render the actual protected shell.
  await context.unroute(`${origin}/admin/inventory`);
  await page.goto(origin+"/admin/inventory");
  await page.getByText("Catalogue Management",{exact:true}).waitFor({state:"visible"});
  const sidebarVersion=row.lock_version;
  const noPrompt=async label=>{
   assert.equal((await status()).body.locked,false,label+" retains valid lease");
   assert.equal(row.lock_version,sidebarVersion,label+" never explicitly locks");
   assert.equal(await page.getByRole("heading",{name:"Admin locked"}).count(),0,label+" does not show PIN");
  };
  await noPrompt("Catalogue");
  await page.getByRole("button",{name:"Open admin navigation"}).click();
  await page.getByRole("button",{name:"Tags",exact:true}).click();
  await page.waitForURL(origin+"/admin/tags");
  await page.getByText("Tags Management",{exact:true}).waitFor({state:"visible"});
  await noPrompt("Tags");
  // Reverify on return from brief background, then navigate to another route.
  await visibility(true);
  await page.getByText("Tags Management",{exact:true}).waitFor({state:"hidden"});
  await visibility(false);
  await page.getByText("Tags Management",{exact:true}).waitFor({state:"visible"});
  await noPrompt("Tags after tab switch");
  await page.getByRole("button",{name:"Open admin navigation"}).click();
  await page.getByRole("button",{name:"Messages",exact:true}).click();
  await page.waitForURL(origin+"/admin/messages");
  await page.getByRole("heading",{name:"Inquiries",exact:true}).waitFor({state:"visible"});
  await noPrompt("Messages");
  await page.getByRole("button",{name:"Open admin navigation"}).click();
  await page.getByRole("button",{name:"Catalogue",exact:true}).click();
  await page.waitForURL(origin+"/admin/inventory");
  await page.getByText("Catalogue Management",{exact:true}).waitFor({state:"visible"});
  await noPrompt("Catalogue again");
  // Restore the minimal unrelated destination for remainder of lock ceremony test.
  await context.route(`${origin}/admin/inventory`,route=>route.fulfill({status:200,body:"Inventory destination"}));


  assert.equal((await command("lock")).status,200);
  assert.equal((await status()).body.locked,true);
  assert.equal((await page.evaluate(async()=>fetch("/api/admin/sessions/current").then(r=>r.status))),423);
  const target="/admin/messages?inquiry="+inquiry;
  const cookies=(await context.cookies()).map(c=>c.name+"="+c.value).join("; ");
  const redirect=await fetch(origin+target,{redirect:"manual",headers:{cookie:cookies}});
  assert.equal(redirect.status,307);assert.equal(new URL(redirect.headers.get("location"),origin).searchParams.get("returnTo"),target);
  await context.route(origin+target,route=>route.fulfill({status:200,body:"Inquiry destination"}));
  await page.goto(new URL(redirect.headers.get("location"),origin).href);
  await page.locator("#unlock-pin").fill("0000");
  await page.getByRole("button",{name:"Unlock",exact:true}).click();
  await page.getByRole("alert").getByText("Incorrect PIN. Try again or sign in by email.").waitFor();
  assert.equal(row.pin_attempts,1);
  await page.locator("#unlock-pin").fill("2468");
  await page.getByRole("button",{name:"Unlock",exact:true}).click();
  await page.waitForURL(origin+target);assert.equal(row.pin_attempts,0);assert.equal((await status()).body.locked,false);
  await command("lock");
  for(let i=0;i<5;i++)assert.equal((await command("pin-unlock",{pin:"0000"})).status,400);
  assert.equal((await command("pin-unlock",{pin:"2468"})).status,429);
  assert.equal(row.pin_attempts,5);assert.equal((await status()).body.locked,true);
  assert.equal((await command("disable")).status,423);
  // Fresh email-authenticated synthetic session, now with actual browser virtual platform auth.
  row=null;const cdp=await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const {authenticatorId}=await cdp.send("WebAuthn.addVirtualAuthenticator",{options:{protocol:"ctap2",transport:"internal",hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
  await page.goto(origin+"/admin/device-setup");
  await page.locator("#device-pin").fill("2468");
  await page.locator("#confirm-device-pin").fill("2468");
  await page.getByRole("button",{name:"Use device verification"}).click({timeout:10000});
  await page.waitForURL(origin+"/admin/inventory");
  assert.ok(row.credential_id&&row.credential_key&&row.pin_hash);
  assert.equal((await cdp.send("WebAuthn.getCredentials",{authenticatorId})).credentials.length,1);
  await command("lock");
  await page.goto(origin+"/admin/unlock?returnTo="+encodeURIComponent(target));
  await page.getByRole("button",{name:"Unlock with device verification"}).click();
  await page.waitForURL(origin+target);
  assert.equal((await status()).body.locked,false);
  active=false;assert.equal((await command("renew")).status,403,"revocation wins over valid device verification");
  await context.close();
 }catch(error){throw new Error(error.message+"\n"+logs,{cause:error});}
 finally{if(browser)await browser.close();app.kill("SIGTERM");fixture.close();}
});
