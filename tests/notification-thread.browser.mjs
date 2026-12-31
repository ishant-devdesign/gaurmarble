// Run after next build configured with loopback URL http://127.0.0.1:54321.
// Synthetic account and settings only; no real email or database data.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
const id="550e8400-e29b-41d4-a716-446655440000", tag="550e8400-e29b-41d4-a716-446655440001";
const email="admin@example.invalid";
const sessionId="550e8400-e29b-41d4-a716-446655440099";
const user={id,aud:"authenticated",role:"authenticated",email,created_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{}};
const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
const token=`${encode({alg:"HS256",typ:"JWT"})}.${encode({sub:id,email,session_id:sessionId,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})}.ZHVtbXk`;
const authSession={access_token:token,refresh_token:"dummy",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user};
const cookie=`sb-127-auth-token=base64-${encode(authSession)}`;
const settings={id,system_email:"fixture@gmail.com",email_app_password:"fixture-secret",smtp_host:"smtp.zoho.in",smtp_port:587,smtp_secure:false,from_name:"Fixture",reply_to:null};
const records=[];
const groupTags=["Color","Thickness","Finish","Stone Type"].map((name,i)=>({id:`550e8400-e29b-41d4-a716-44665544001${i}`,name,slug:name.toLowerCase().replace(" ","-"),icon:"tag",is_system:true,tags:[{id:`550e8400-e29b-41d4-a716-44665544002${i}`,name:`Fixture ${name}`,slug:`fixture-${i}`}]}));
let chosenTags=[groupTags[0].tags[0].id];
const message={id,name:"Fixture Customer",email:"customer@example.invalid",phone:"",message:"Fixture inquiry",created_at:"2026-12-30T00:00:00Z",status:"new",deleted_at:null,quote_items:[{id,name:"Fixture Granite",serial_number:"M-01",quantity:"2 slabs",notes:"Matte"}],notification_status:"sent",notification_message_id:"<real-admin@fixture.invalid>",notification_mailbox_provider:"gmail"};
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1:54321");
 const send=(data,status=200,headers={})=>{res.writeHead(status,{"Content-Type":"application/json",...headers});res.end(JSON.stringify(data));};
 if(url.pathname==="/auth/v1/user") return send(user);
 if(url.pathname==="/auth/v1/verify"||url.pathname==="/auth/v1/token") return send(authSession);
 if(url.pathname==="/auth/v1/logout") return send({},204);
 if(url.pathname==="/rest/v1/admin_device_unlock")return send([]);
 if(url.pathname==="/rest/v1/rpc/gaur_record_admin_session"){
   let raw="";for await(const chunk of req)raw+=chunk;
   const body=JSON.parse(raw);records.push({path:url.pathname,body});
   return send(body.p_session_id===sessionId&&body.p_user_id===id);
 }
 if(url.pathname==="/rest/v1/rpc/gaur_cleanup_admin_sessions")return send(null);
 if(url.pathname==="/rest/v1/admin_owners") return send([]);
 if(url.pathname==="/rest/v1/admin_login_sessions")return send([{session_id:sessionId,user_id:id,email,device:"Computer",browser:"Chrome",operating_system:"Windows",ip_address:"203.0.113.1",city:"Delhi",region:"DL",country:"IN",login_at:"2026-12-30T00:00:00Z",first_seen_at:"2026-12-30T00:00:00Z",last_active_at:"2026-12-31T00:00:00Z",ended_at:null,end_reason:null}]);
 if(url.pathname==="/rest/v1/admin_emails") return send({id});
 if(url.pathname==="/rest/v1/system_settings"&&req.method==="GET"){
   const fields=url.searchParams.get("select").split(",");
   return send(Object.fromEntries(fields.map(field=>[field,settings[field]])));
 }
 if(url.pathname==="/rest/v1/system_settings"&&req.method==="PATCH"){
   let raw="";for await(const chunk of req)raw+=chunk;
   records.push({path:url.pathname,body:JSON.parse(raw)});
   return send({},204);
 }
 if(url.pathname==="/rest/v1/tag_groups")return send(groupTags);
 if(url.pathname==="/rest/v1/entry_tags")return send(chosenTags.map(tag_id=>({tag_id})));
 if(url.pathname==="/rest/v1/catalogue_entries"){
   records.push({path:url.pathname,method:req.method,params:Object.fromEntries(url.searchParams)});
   if(req.method==="PATCH")return send({},204);
   if(url.searchParams.has("serial_number"))return send([]);
   if(url.searchParams.has("id"))return send([{id,status:"draft",name:"Granite",serial_number:"1",image_url:"/fixture.png"}]);
   return send([{id,serial_number:"1",name:"Granite",status:"published",updated_at:"2026-12-30T00:00:00Z",description:"Fixture granite stone",entry_tags:[]}],206,{"Content-Range":"0-0/1"});
 }
 if(url.pathname==="/rest/v1/contact_messages"){
   records.push({path:url.pathname,method:req.method,params:Object.fromEntries(url.searchParams)});
   if(req.method==="HEAD"){res.writeHead(200,{"Content-Range":"0-0/0"});return res.end();}
   if(req.method==="GET")return send([message],200);
   if(req.method==="PATCH"){let raw="";for await(const chunk of req)raw+=chunk;Object.assign(message,JSON.parse(raw));return send([message],200);}
   return send([{id}],200);
 }
 return send({error:"Fixture got unexpected request",path:url.pathname},404);
});
test("authenticated browser inbox: accepted Gmail reference, legacy/Zoho fallback, fresh reply only", {timeout:60000},async()=>{
 fixture.listen(54321,"127.0.0.1"); await once(fixture,"listening");
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
 const browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-background-networking"]});
 try{
  for(let i=0;i<100;i++){try{if((await fetch("http://127.0.0.1:54322/")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const context=await browser.newContext({viewport:{width:1280,height:820},reducedMotion:"reduce"});
  await context.addCookies([{name:"sb-127-auth-token",value:cookie.split("=").slice(1).join("="),domain:"127.0.0.1",path:"/"}]);
  await context.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:")?r.continue():r.abort());
  const page=await context.newPage();
  const show=async()=>{
   await page.goto("http://127.0.0.1:54322/admin/messages");
   await page.getByRole("heading",{name:"Inquiries",exact:true}).waitFor();
   await page.getByRole("button",{name:/Fixture Customer/}).click();
   await page.getByRole("heading",{name:"Email conversation"}).waitFor();
  };
  await show();
  const gmail=page.getByRole("link",{name:"Search for notification in Gmail"});
  await page.getByText(/Gmail opens the configured mailbox/).waitFor();
  assert.equal(await gmail.getAttribute("href"),"https://mail.google.com/mail/?authuser=fixture%40gmail.com#search/rfc822msgid%3Areal-admin%40fixture.invalid");
  assert.equal(await gmail.getAttribute("rel"),"noopener noreferrer");
  assert.match(await page.getByRole("link",{name:"Reply in Gmail"}).getAttribute("href"),/^\/api\/admin\/messages\/gmail-thread\?id=/);
  // The fixture mailbox is deliberately not the authorized production mailbox.
  // The protected route must redirect to exact Gmail search WITHOUT accessing IMAP.
  const directUrl="http://127.0.0.1:54322/api/admin/messages/gmail-thread?id="+id;
  assert.equal((await fetch(directUrl,{redirect:"manual"})).status,401);
  const cross=await fetch(directUrl,{headers:{cookie,"sec-fetch-site":"cross-site"},redirect:"manual"});assert.equal(cross.status,403);
  const reply=await fetch(directUrl,{headers:{cookie,"sec-fetch-site":"same-origin"},redirect:"manual"});
  assert.equal(reply.status,303);assert.equal(reply.headers.get("location"),await gmail.getAttribute("href"));

  await page.getByText("Message-ID reference",{exact:true}).click();
  await page.getByText("<real-admin@fixture.invalid>",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Share via WhatsApp"}).click();
  const share=page.getByRole("textbox",{name:"Inquiry message to share"});
  assert.match(await share.inputValue(),/Fixture Granite/);
  assert.match(await share.inputValue(),/2 slabs/);
  const whatsapp=page.getByRole("link",{name:"Open WhatsApp",exact:true});
  const whatsappUrl=new URL(await whatsapp.getAttribute("href"));
  assert.equal(whatsappUrl.origin,"https://wa.me");
  assert.equal(whatsappUrl.pathname,"/");
  assert.match(whatsappUrl.searchParams.get("text"),/Fixture Customer/);
  await page.getByRole("button",{name:"Reply to customer"}).click();
  const replyDraft=page.getByRole("textbox",{name:"Customer reply draft"});
  assert.match(await replyDraft.inputValue(),/Hello Fixture/);
  await replyDraft.fill("Hello from the test fixture");
  assert.equal(new URL(await whatsapp.getAttribute("href")).searchParams.get("text"),"Hello from the test fixture");
  // Notification clicks fetch the exact protected inquiry independently of paging.
  await page.goto("http://127.0.0.1:54322/admin/messages?inquiry="+id);
  await page.getByRole("heading",{name:"Fixture Customer",exact:true}).waitFor();
  assert.ok(records.some(record=>record.path==="/rest/v1/contact_messages"&&record.params?.request_id==="eq."+id));
  // No external link is activated.
  message.notification_mailbox_provider="zoho_in";settings.system_email=email;
  await show();
  assert.equal(await page.getByRole("link",{name:"Open Zoho Mail"}).getAttribute("href"),"https://mail.zoho.in/");
  assert.equal(await page.getByRole("link",{name:"Reply in Gmail"}).count(),0);
  assert.equal(await page.getByRole("link",{name:"Compose new email"}).getAttribute("href"),"mailto:customer@example.invalid");
  assert.equal(await page.getByRole("button",{name:"Copy Message-ID"}).count(),1);
  message.notification_message_id=null;message.notification_mailbox_provider=null;message.notification_status=null;
  await show();
  await page.getByText("Mailbox link uses the current system settings, not a verified historical mailbox.",{exact:true}).waitFor();
  assert.equal(await page.getByRole("link",{name:"Open Zoho Mail"}).getAttribute("href"),"https://mail.zoho.in/");
  assert.equal(await page.getByRole("button",{name:"Copy expected subject"}).count(),1);
  assert.equal(await page.getByRole("button",{name:"Copy Message-ID"}).count(),0);
  assert.equal(await page.getByText("fixture-secret",{exact:true}).count(),0);
  settings.system_email="fixture@gmail.com";settings.smtp_host="smtp.gmail.com";
  await show();
  const fallback=page.getByRole("link",{name:"Find inquiry in Gmail"});
  await fallback.waitFor();
  assert.match(decodeURIComponent(new URL(await fallback.getAttribute("href")).hash),/subject:"New Contact Message from Fixture Customer" "customer@example.invalid"/);
  message.notification_status="failed";
  await show();
  await page.getByText("No accepted email reference is recorded.",{exact:false}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Copy subject"}).count(),0);
  assert.ok(records.some(record=>record.path==="/rest/v1/rpc/gaur_record_admin_session" && record.body.p_session_id===sessionId && record.body.p_user_id===id), "authenticated browser must pass the new session-record guard");
  console.log("Verified real rendered Gmail search, Zoho fallback, legacy current mailbox, failed delivery fallback, and explicit new reply; authenticated session guard passed; no link activated.");
 }catch(err){throw new Error(`Browser fixture failed: ${err.message}\n${logs}`);}
 finally{await browser.close();app.kill("SIGTERM");fixture.closeAllConnections();fixture.close();}
});
