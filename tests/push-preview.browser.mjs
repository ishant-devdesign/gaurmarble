// Production app with only loopback Supabase and a synthetic PushManager;
// no external push provider is called, no real notification is sent.
import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {createECDH,randomBytes} from "node:crypto";
const dbOrigin="http://127.0.0.1:54321",origin="http://localhost:54322";
const uid="550e8400-e29b-41d4-a716-446655440000",sid="550e8400-e29b-41d4-a716-446655440099";
const email="push-test@example.invalid",encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const user={id:uid,aud:"authenticated",role:"authenticated",email,created_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{}};
const expiry=Math.floor(Date.now()/1000)+3600;
const token=`${encode({alg:"HS256",typ:"JWT"})}.${encode({sub:uid,email,session_id:sid,role:"authenticated",exp:expiry})}.ZHVtbXk`;
const auth={access_token:token,refresh_token:"fixture-refresh",expires_in:3600,expires_at:expiry,token_type:"bearer",user};
const point=createECDH("prime256v1");point.generateKeys();
const subscription={endpoint:"https://fcm.googleapis.com/fcm/send/synthetic",keys:{p256dh:point.getPublicKey().toString("base64url"),auth:randomBytes(16).toString("base64url")}};
const settings={id:uid,system_email:email,smtp_host:"smtp.example.invalid",smtp_port:587,smtp_secure:false,from_name:"Fixture",reply_to:null};
let row=null,active=true;
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,dbOrigin);let raw="";for await(const x of req)raw+=x;const body=raw?JSON.parse(raw):{};
 const send=(data,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(data));};
 if(url.pathname==="/auth/v1/user")return send(user);
 if(url.pathname==="/auth/v1/token")return send(auth);
 if(url.pathname==="/rest/v1/rpc/gaur_record_admin_session")return send(active&&body.p_session_id===sid&&body.p_user_id===uid);
 if(url.pathname==="/rest/v1/admin_device_unlock")return send([]);
 if(url.pathname==="/rest/v1/admin_owners")return send([]);
 if(url.pathname==="/rest/v1/system_settings")return send(settings);
 if(url.pathname==="/rest/v1/admin_push_keys")return send([{public_key:subscription.keys.p256dh,private_key:"fixture-only"}]);
 if(url.pathname==="/rest/v1/admin_push_subscriptions"){
  if(req.method==="GET")return send(row?[row]:[]);
  if(req.method==="POST"){assert.equal(body.session_id,sid);row={...body};return send({},201);}
  if(req.method==="PATCH"){assert.equal(url.searchParams.get("session_id"),"eq."+sid);Object.assign(row,body);return send(row);}
  if(req.method==="DELETE"){row=null;return send({},200);}
 }
 return send({error:"Unexpected fixture request",path:url.pathname},404);
});
test("mobile onboarding and settings persist explicit detailed notification opt-in",{skip:!process.env.GAUR_PLAYWRIGHT_MODULE,timeout:90000},async()=>{
 fixture.listen(54321,"127.0.0.1");await once(fixture,"listening");
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:dbOrigin,NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-background-networking"]});
  for(let i=0;i<100;i++){try{if((await fetch("http://127.0.0.1:54322/admin")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.grantPermissions(["notifications"],{origin});
  await context.addCookies([{name:"sb-127-auth-token",value:"base64-"+encode(auth),url:origin}]);
  await context.addInitScript(sub=>{
   // Headless Chromium in this environment returns denied even after grantPermissions.
   // Keep the synthetic OS permission consistent with our synthetic subscription;
   // production still checks the real permission before displaying "enabled".
   Object.defineProperty(Notification,"permission",{configurable:true,get:()=>"granted"});
   Notification.requestPermission=async()=>"granted";
   const mock=()=>({toJSON:()=>sub,unsubscribe:async()=>{localStorage.removeItem("syntheticPush");return true}});
   PushManager.prototype.getSubscription=async()=>localStorage.getItem("syntheticPush")?mock():null;
   PushManager.prototype.subscribe=async()=>{localStorage.setItem("syntheticPush","1");return mock()};
  },subscription);
  // Abort unexpected external network attempts, including a real push provider.
  await context.route("**/*",route=>[origin,dbOrigin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
  const page=await context.newPage();
  await page.goto(origin+"/admin/device-setup");
  const privateRadio=page.getByRole("radio",{name:/Private \(recommended\)/});
  const detailRadio=page.getByRole("radio",{name:/Detailed preview/});
  await privateRadio.waitFor();assert.ok(await privateRadio.isChecked());assert.equal(await detailRadio.isChecked(),false);
  await page.getByText(/Detailed previews can expose customer information/).waitFor();
  await detailRadio.check();
  await page.getByRole("button",{name:"Enable alerts on this device"}).click();
  await page.getByText("Alerts are enabled on this device.",{exact:true}).waitFor();
  assert.equal(row.detailed_preview,true);assert.equal(row.session_id,sid);
  await page.goto(origin+"/admin/settings");
  await page.getByRole("button",{name:"Notifications",exact:true}).click();
  await detailRadio.waitFor();await page.getByRole("button",{name:"Turn off alerts"}).waitFor();
  assert.ok(await detailRadio.isChecked());
  await privateRadio.click();
  await page.getByText("Future alerts will hide customer details.",{exact:true}).waitFor();
  assert.equal(row.detailed_preview,false);assert.ok(await privateRadio.isChecked());
  await page.reload();await page.getByRole("button",{name:"Notifications",exact:true}).click();
  await privateRadio.waitFor();await page.getByRole("button",{name:"Turn off alerts"}).waitFor();assert.ok(await privateRadio.isChecked());
  const invalid=await page.evaluate(async()=>fetch("/api/admin/push",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"set-preview",detailedPreview:"true"})}).then(r=>r.status));
  assert.equal(invalid,400);assert.equal(row.detailed_preview,false);
  active=false;
  assert.equal(await page.evaluate(async()=>fetch("/api/admin/push",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"set-preview",detailedPreview:true})}).then(r=>r.status)),403);
  assert.equal(row.detailed_preview,false);
  await context.close();
 }catch(error){throw new Error(error.message+"\n"+logs,{cause:error})}
 finally{if(browser)await browser.close();app.kill("SIGTERM");fixture.close();}
});
