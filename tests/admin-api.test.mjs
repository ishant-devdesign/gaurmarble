// Run after next build configured with loopback URL http://127.0.0.1:54321.
// Synthetic account and settings only; no real email or database data.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
const id="550e8400-e29b-41d4-a716-446655440000", tag="550e8400-e29b-41d4-a716-446655440001";
const email="admin@example.invalid";
const sessionId="550e8400-e29b-41d4-a716-446655440099", otherSession="550e8400-e29b-41d4-a716-446655440098";
let active=true, isOwner=false, deviceRow=null;
const user={id,aud:"authenticated",role:"authenticated",email,created_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{}};
const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
const token=`${encode({alg:"HS256",typ:"JWT"})}.${encode({sub:id,email,session_id:sessionId,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})}.ZHVtbXk`;
const authSession={access_token:token,refresh_token:"dummy",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user};
const cookie=`sb-127-auth-token=base64-${encode(authSession)}`;
const settings={id,system_email:email,email_app_password:"fixture-secret",smtp_host:"smtp.zoho.in",smtp_port:587,smtp_secure:false,from_name:"Fixture",reply_to:null};
const records=[];
const groupTags=["Color","Thickness","Finish","Stone Type"].map((name,i)=>({id:`550e8400-e29b-41d4-a716-44665544001${i}`,name,slug:name.toLowerCase().replace(" ","-"),icon:"tag",is_system:true,tags:[{id:`550e8400-e29b-41d4-a716-44665544002${i}`,name:`Fixture ${name}`,slug:`fixture-${i}`}]}));
let chosenTags=[groupTags[0].tags[0].id];
const message={id,name:"Fixture Customer",email:"customer@example.invalid",phone:"",message:"Fixture inquiry",created_at:"2026-12-30T00:00:00Z",status:"new",deleted_at:null,quote_items:[],notification_status:"failed"};
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1:54321");
 const send=(data,status=200,headers={})=>{res.writeHead(status,{"Content-Type":"application/json",...headers});res.end(JSON.stringify(data));};
 if(url.pathname==="/auth/v1/user") return send(user);
 if(url.pathname==="/auth/v1/verify"||url.pathname==="/auth/v1/token") return send(authSession);
 if(url.pathname==="/auth/v1/logout") return send({},204);
 if(url.pathname==="/rest/v1/admin_device_unlock"){
   if(req.method==="GET")return send(deviceRow?[deviceRow]:[]);
   let raw="";for await(const chunk of req)raw+=chunk;
   const body=JSON.parse(raw);
   if(req.method==="POST"){deviceRow={enabled:false,dismissed:false,pin_attempts:0,lock_version:0,...body};return send(deviceRow);}
   if(req.method==="PATCH"){Object.assign(deviceRow,body);return send(deviceRow);}
 }
 if(url.pathname==="/rest/v1/rpc/gaur_record_admin_session"){
   let raw="";for await(const chunk of req)raw+=chunk;
   const body=JSON.parse(raw);records.push({path:url.pathname,body});
   return send(active&&body.p_session_id===sessionId&&body.p_user_id===id);
 }
 if(url.pathname==="/rest/v1/rpc/gaur_cleanup_admin_sessions")return send(null);
 if(url.pathname==="/rest/v1/rpc/gaur_end_admin_session"){
   let raw="";for await(const chunk of req)raw+=chunk;const body=JSON.parse(raw);
   if(body.p_target_session===sessionId&&!body.p_end_current)return send(false);
   if(body.p_target_session===sessionId&&body.p_end_current)active=false;
   return send(body.p_actor_session===sessionId);
 }
 if(url.pathname==="/rest/v1/admin_owners") return send(isOwner?[{email}]:[]);
 if(url.pathname==="/rest/v1/admin_login_sessions"){
   const mine={session_id:sessionId,user_id:id,email,device:"Computer",browser:"Chrome",operating_system:"Windows",ip_address:"203.0.113.1",city:"Delhi",region:"DL",country:"IN",login_at:"2026-12-30T00:00:00Z",first_seen_at:"2026-12-30T00:00:00Z",last_active_at:"2026-12-31T00:00:00Z",ended_at:null,end_reason:null};
   const other={...mine,session_id:otherSession,user_id:tag,email:"other@example.invalid"};
   return send(url.searchParams.get("user_id")?[mine]:[mine,other]);
 }

 if(url.pathname==="/rest/v1/admin_emails") return send({id});
 if(url.pathname==="/rest/v1/system_settings"&&req.method==="GET"){
   const fields=url.searchParams.get("select").split(",");
   return send(Object.fromEntries(fields.map(field=>[field,settings[field]])));
 }
 if(url.pathname==="/rest/v1/rpc/gaur_update_mail_settings"){
   let raw="";for await(const chunk of req)raw+=chunk;const body=JSON.parse(raw);
   records.push({path:url.pathname,body});
   if(!isOwner)return send({code:"42501",message:"Owner required"},403);
   return send(body.p_session_id===sessionId&&body.p_user_id===id&&body.p_id===id);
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
test("admin settings projection preserves password; tag count uses pre-pagination filter; delete only from bin", {timeout:90000},async()=>{
 fixture.listen(54321,"127.0.0.1"); await once(fixture,"listening");
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 try {
  for(let i=0;i<100;i++){try{if((await fetch("http://127.0.0.1:54322/")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const blocked=await fetch("http://127.0.0.1:54322/admin/entry/new",{redirect:"manual"});
  assert.equal(blocked.status,307);assert.equal(blocked.headers.get("location"),"/admin");
  const api=async(path,body)=>{
    const r=await fetch(`http://127.0.0.1:54322${path}`,{headers:{cookie,origin:"http://127.0.0.1:54322","Content-Type":"application/json"},...(body?{method:"POST",body:JSON.stringify(body)}:{})});
    return [r.status,await r.json()];
  };
  assert.equal((await api("/api/admin/sessions/current"))[0],200);
  const setup=await api("/api/admin/device-unlock");assert.equal(setup[0],200);assert.equal(setup[1].enabled,false);assert.equal(setup[1].dismissed,false);
  const skipped=await api("/api/admin/device-unlock",{action:"skip"});assert.equal(skipped[0],200);assert.equal(skipped[1].dismissed,true);assert.equal(skipped[1].enabled,false);
  assert.equal((await api("/api/admin/sessions/current"))[0],200);
  const normalSessions=await api("/api/admin/sessions");assert.equal(normalSessions[0],200);assert.equal(normalSessions[1].role,"admin");assert.equal(normalSessions[1].sessions.length,1);assert.equal(normalSessions[1].sessions[0].current,true);
  isOwner=true;const ownerSessions=await api("/api/admin/sessions");assert.equal(ownerSessions[1].role,"owner");assert.equal(ownerSessions[1].sessions.length,2);isOwner=false;
  assert.equal((await api("/api/admin/sessions/end",{sessionId}))[0],400);
  // Real callback route, synthetic GoTrue verify response, no actual email or OTP.
  const callback=await fetch("http://127.0.0.1:54322/api/admin/auth/callback?token_hash=synthetic",{redirect:"manual"});
  assert.equal(callback.status,307);assert.match(callback.headers.get("location"),/\/admin\/device-setup$/);assert.match(callback.headers.get("set-cookie")??"",/sb-127-auth-token/);
  const pkce=await fetch("http://127.0.0.1:54322/api/admin/auth/callback?code=synthetic",{redirect:"manual",headers:{cookie:`sb-127-auth-token-code-verifier=base64-${encode("fixture-verifier")}`}});
  assert.equal(pkce.status,307);assert.match(pkce.headers.get("location"),/\/admin\/device-setup$/);assert.match(pkce.headers.get("set-cookie")??"",/sb-127-auth-token/);

  const [status,data]=await api("/api/admin/settings/get"); assert.equal(status,200);assert.equal(data.settings.provider,"zoho");assert.ok(!("email_app_password" in data.settings));assert.equal(data.settings.system_email,email);
  assert.equal((await api("/api/admin/settings/update",{...settings,email_app_password:"",provider:"zoho"}))[0],403);
  isOwner=true;assert.equal((await api("/api/admin/settings/update",{...settings,email_app_password:"",provider:"zoho"}))[0],200);isOwner=false;
  const patch=records.filter(row=>row.path==="/rest/v1/rpc/gaur_update_mail_settings").at(-1).body;assert.ok(!("provider" in patch));assert.ok(!("email_app_password" in patch));assert.equal(patch.p_new_password,null);assert.equal(patch.p_smtp_host,settings.smtp_host);
  assert.equal((await api("/api/admin/settings/update",{...settings,smtp_host:"attacker.invalid",email_app_password:""}))[0],400);
  const [catalogueStatus,catalogue]=await api(`/api/admin/catalogue/list?page=1&limit=10&tagIds=${tag}`);
  assert.equal(catalogueStatus,200);assert.equal(catalogue.totalCount,1);
  const cat=records.find(row=>row.path==="/rest/v1/catalogue_entries"&&row.params?.["filter_tag_0.tag_id"]===`eq.${tag}`)?.params;
  assert.ok(cat,"Expected the actual filtered catalogue request, not the homepage SSR prefetch");
  assert.ok(cat.select.includes("filter_tag_0:entry_tags!inner(tag_id)"));assert.equal(cat["filter_tag_0.tag_id"],`eq.${tag}`);
  assert.equal((await api("/api/admin/messages/delete-permanent",{ids:[id]}))[0],200);
  const remove=records.find(row=>row.method==="DELETE");assert.equal(remove.params.deleted_at,"not.is.null");
  assert.equal((await api("/api/admin/catalogue/publish",{entryId:id,reviewedRequiredTags:true}))[0],422);
  chosenTags=groupTags.flatMap(group=>group.tags.map(tag=>tag.id));
  assert.equal((await api("/api/admin/catalogue/publish",{entryId:id}))[0],422);
  assert.equal((await api("/api/admin/catalogue/publish",{entryId:id,reviewedRequiredTags:true}))[0],200);
  if(process.env.GAUR_PLAYWRIGHT_MODULE){
    const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
    const browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox"]});
    try{
      const normal=await browser.newContext({viewport:{width:1536,height:900},reducedMotion:"no-preference"});
      await normal.addCookies([{name:"sb-127-auth-token",value:cookie.split("=").slice(1).join("="),domain:"127.0.0.1",path:"/"}]);
      await normal.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:")?route.continue():route.abort());
      const motionPage=await normal.newPage();
      await motionPage.goto("http://127.0.0.1:54322/admin/messages");
      await motionPage.getByRole("heading",{name:"Inquiries",exact:true}).waitFor();
      await motionPage.waitForTimeout(300);
      const sampleMove=async label=>motionPage.evaluate(label=>new Promise(resolve=>{
        const aside=document.querySelector("aside");
        const sidebar=aside.getBoundingClientRect(); const frames=[];
        const button=[...aside.querySelectorAll("button")].find(el=>el.innerText.trim()===label);
        button.click();
        const start=performance.now();
        function frame(){
          const panel=document.querySelector("main > div");
          if(panel){
            const style=getComputedStyle(panel),bounds=aside.getBoundingClientRect();
            frames.push({y:new DOMMatrixReadOnly(style.transform==="none"?undefined:style.transform).m42,opacity:Number(style.opacity),blur:style.filter,sidebar:[bounds.x,bounds.y,bounds.width,bounds.height],inert:panel.inert,path:panel.querySelector("[data-route-skeleton]")?"/admin/"+panel.querySelector("[data-route-skeleton]").getAttribute("data-route-skeleton"):location.pathname});
          }
          if(performance.now()-start<1400)requestAnimationFrame(frame);else resolve({frames,sidebar:[sidebar.x,sidebar.y,sidebar.width,sidebar.height]});
        }
        requestAnimationFrame(frame);
      }),label);
      const down=await sampleMove("Settings");
      await motionPage.getByText("New Email App Password (leave blank to keep existing)").waitFor();
      const up=await sampleMove("Messages");
      await motionPage.getByRole("heading",{name:"Inquiries",exact:true}).waitFor();
      for(const result of [down,up]){
        assert.ok(result.frames.every(frame=>JSON.stringify(frame.sidebar)===JSON.stringify(result.sidebar)),"sidebar moved");
        assert.ok(result.frames.some(frame=>frame.blur.includes("blur(")&&frame.opacity<1),"blur transition missing");
        assert.equal(result.frames.at(-1).inert,false);
      }
      assert.ok(down.frames.some(frame=>frame.path==="/admin/messages"&&frame.y<-.25),"downward exit should move up");
      assert.ok(down.frames.some(frame=>frame.path==="/admin/settings"&&frame.y>.25),"downward entrance should start below");
      assert.ok(up.frames.some(frame=>frame.path==="/admin/settings"&&frame.y>.25),"upward exit should move down");
      assert.ok(up.frames.some(frame=>frame.path==="/admin/messages"&&frame.y<-.25),"upward entrance should start above");
      console.log("Directional motion evidence",JSON.stringify({down:{minY:Math.min(...down.frames.map(f=>f.y)),maxY:Math.max(...down.frames.map(f=>f.y))},up:{minY:Math.min(...up.frames.map(f=>f.y)),maxY:Math.max(...up.frames.map(f=>f.y))},sidebarStable:true}));
      await normal.close();
      const context=await browser.newContext({viewport:{width:1280,height:820},reducedMotion:"reduce"});
      await context.addCookies([{name:"sb-127-auth-token",value:cookie.split("=").slice(1).join("="),domain:"127.0.0.1",path:"/"}]);
      await context.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:")?route.continue():route.abort());
      const page=await context.newPage();
      page.on("pageerror",error=>logs+="\nBROWSER: "+error.message);
      await page.goto("http://127.0.0.1:54322/admin/messages");
      await page.getByRole("heading",{name:"Inquiries",exact:true}).waitFor();
      await page.getByText("Fixture Customer",{exact:true}).waitFor();
      await page.getByRole("checkbox",{name:"Select inquiry from Fixture Customer"}).check();
      await page.getByText("1 selected",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Clear",exact:true}).click();
      await page.getByRole("button",{name:/Fixture Customer/}).click();
      await page.getByRole("heading",{name:"Fixture Customer"}).waitFor();
      await page.getByText("Fixture inquiry",{exact:true}).waitFor();
      await page.locator("aside").first().evaluate(el=>el.dataset.persistentTest="yes");
      await page.locator("aside").first().getByRole("button",{name:"Settings",exact:true}).click();
      await page.getByText("New Email App Password (leave blank to keep existing)").waitFor();
      await page.getByRole("button",{name:"Login sessions",exact:true}).click();
      await page.getByRole("heading",{name:"Login sessions",exact:true}).waitFor();
      await page.getByText("Admin access",{exact:true}).waitFor();
      await page.getByText("This device",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Email settings",exact:true}).click();
      assert.equal(await page.locator("aside").first().getAttribute("data-persistent-test"),"yes");
      await page.locator("aside").first().getByRole("button",{name:"Messages",exact:true}).click();
      await page.getByRole("heading",{name:"Inquiries",exact:true}).waitFor();
      await page.locator("aside").first().getByRole("button",{name:"Catalogue",exact:true}).click();
      await page.getByRole("heading",{name:"Granite",exact:true}).waitFor({timeout:8000});
      assert.equal(await page.locator("main [inert]").count(),0);
      await page.getByText("Published",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Edit Granite",exact:true}).waitFor();
      await page.getByRole("button",{name:"Delete Granite",exact:true}).waitFor();
      await page.goto("http://127.0.0.1:54322/admin/entry/new");
      await page.getByText("Step 1 of 3 · Stone details").waitFor();
      assert.equal(await page.locator('input[type="file"][capture="environment"]').count(),1);
      await page.getByLabel("Serial Number",{exact:true}).fill("TEST-NEW");
      await page.getByLabel("Name",{exact:true}).fill("Fixture Stone");
      assert.equal(await page.getByRole("button",{name:"Next",exact:true}).isDisabled(),true);
      await page.locator('input[type="file"]').first().setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZioAAAAASUVORK5CYII=","base64")});
      await page.getByRole("button",{name:"Save",exact:true}).click();
      await page.getByRole("button",{name:"Next",exact:true}).click();
      await page.getByText("Step 2 of 3 · Classification").waitFor();
      assert.ok(await page.getByRole("button",{name:"Publish entry",exact:true}).isDisabled());
      for(const name of ["Fixture Color","Fixture Thickness","Fixture Finish","Fixture Stone Type"]){
        await page.getByRole("button",{name,exact:true}).click();
      }
      assert.ok(await page.getByRole("button",{name:"Publish entry",exact:true}).isDisabled());
      await page.getByRole("checkbox",{name:/I reviewed and confirm/}).check();
      assert.equal(await page.getByRole("button",{name:"Publish entry",exact:true}).isEnabled(),true);
      // Exit without publishing. The fixture API tests publication independently.

    }finally{await browser.close();}
  }
  assert.equal((await api("/api/admin/sessions/end",{sessionId:"current"}))[0],200);
  assert.equal((await api("/api/admin/sessions/current"))[0],403);
  const revokedPage=await fetch("http://127.0.0.1:54322/admin/entry/new",{headers:{cookie},redirect:"manual"});
  assert.equal(revokedPage.status,307);assert.equal(revokedPage.headers.get("location"),"/admin");

 } catch(err){throw new Error(`Fixture failed: ${err.message}\n${logs}`);} finally{app.kill("SIGTERM");fixture.close();}
});
