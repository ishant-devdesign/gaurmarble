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
let active=true, isOwner=false;
const user={id,aud:"authenticated",role:"authenticated",email,created_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{}};
const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
const token=`${encode({alg:"HS256",typ:"JWT"})}.${encode({sub:id,email,session_id:sessionId,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})}.ZHVtbXk`;
const authSession={access_token:token,refresh_token:"dummy",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user};
const cookie=`sb-127-auth-token=base64-${encode(authSession)}`;
const settings={id,system_email:email,email_app_password:"fixture-secret",smtp_host:"smtp.zoho.in",smtp_port:587,smtp_secure:false,from_name:"Fixture",reply_to:null};
const records=[];
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let failPublic=false;
const groupTags=["Color","Thickness","Finish","Stone Type"].map((name,i)=>({id:`550e8400-e29b-41d4-a716-44665544001${i}`,name,slug:name.toLowerCase().replace(" ","-"),icon:"tag",is_system:true,tags:[{id:`550e8400-e29b-41d4-a716-44665544002${i}`,name:`Fixture ${name}`,slug:`fixture-${i}`}]}));
let chosenTags=[groupTags[0].tags[0].id];
const message={id,name:"Fixture Customer",email:"customer@example.invalid",phone:"",message:"Fixture inquiry",created_at:"2026-12-30T00:00:00Z",status:"new",deleted_at:null,quote_items:[],notification_status:"failed"};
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
   await wait(700);
   const mine={session_id:sessionId,user_id:id,email,device:"Computer",browser:"Chrome",operating_system:"Windows",ip_address:"203.0.113.1",city:"Delhi",region:"DL",country:"IN",login_at:"2026-12-30T00:00:00Z",first_seen_at:"2026-12-30T00:00:00Z",last_active_at:"2026-12-31T00:00:00Z",ended_at:null,end_reason:null};
   const other={...mine,session_id:otherSession,user_id:tag,email:"other@example.invalid"};
   return send(url.searchParams.get("user_id")?[mine]:[mine,other]);
 }

 if(url.pathname==="/rest/v1/admin_emails") return send({id});
 if(url.pathname==="/rest/v1/system_settings"&&req.method==="GET"){
   await wait(700);
   const fields=url.searchParams.get("select").split(",");
   return send(Object.fromEntries(fields.map(field=>[field,settings[field]])));
 }
 if(url.pathname==="/rest/v1/system_settings"&&req.method==="PATCH"){
   let raw="";for await(const chunk of req)raw+=chunk;
   records.push({path:url.pathname,body:JSON.parse(raw)});
   return send({},204);
 }
 if(url.pathname==="/rest/v1/tag_groups"){await wait(700);return send(groupTags);}
 if(url.pathname==="/rest/v1/entry_tags")return send(chosenTags.map(tag_id=>({tag_id})));
 if(url.pathname==="/rest/v1/catalogue_entries"){
   records.push({path:url.pathname,method:req.method,params:Object.fromEntries(url.searchParams)});
   if(req.method==="PATCH")return send({},204);
   if(url.searchParams.has("serial_number"))return send([]);
   if(url.searchParams.has("id"))return send([{id,status:"draft",name:"Granite",serial_number:"1",image_url:"/fixture.png"}]);
   const select=url.searchParams.get("select")??"";
   if(failPublic&&!select.includes("status")){await wait(700);return send({message:"synthetic unavailable"},503);}
   await wait(url.searchParams.get("offset")==="10"?1600:800);
   const all=Array.from({length:25},(_,i)=>({id:`550e8400-e29b-41d4-a716-44665544${String(i+1000).padStart(4,"0")}`,serial_number:String(i+1),name:`Stone ${i+1}`,status:"published",updated_at:"2026-12-30T00:00:00Z",description:i===1?"Different-length fixture description with more details. ".repeat(8):"Fixture stone",entry_tags:[]}));
   const offset=Number(url.searchParams.get("offset")??0),limit=Number(url.searchParams.get("limit")??25);
   const rows=url.searchParams.has("filter_tag_0.tag_id")?all.slice(0,1):all;
   const result=rows.slice(offset,offset+limit);
   return send(result,206,{"Content-Range":`${offset}-${Math.max(offset,offset+result.length-1)}/${rows.length}`});
 }
 if(url.pathname==="/rest/v1/contact_messages"){
   records.push({path:url.pathname,method:req.method,params:Object.fromEntries(url.searchParams)});
   if(req.method==="HEAD"){res.writeHead(200,{"Content-Range":"0-0/0"});return res.end();}
   if(req.method==="GET"){await wait(700);return send([message],200);}
   if(req.method==="PATCH"){let raw="";for await(const chunk of req)raw+=chunk;Object.assign(message,JSON.parse(raw));return send([message],200);}
   return send([{id}],200);
 }
 return send({error:"Fixture got unexpected request",path:url.pathname},404);
});

test("destination skeletons, always-mounted pagination, prefetched request deduplication and public retry", {skip:!process.env.GAUR_PLAYWRIGHT_MODULE,timeout:120000},async()=>{
 fixture.listen(54321,"127.0.0.1");await once(fixture,"listening");
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let log="";app.stdout.on("data",x=>log+=x);app.stderr.on("data",x=>log+=x);
 let browser;
 try{
  for(let i=0;i<100;i++){try{if((await fetch("http://127.0.0.1:54322/")).ok)break;}catch{}await wait(200);}
  const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
  browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox"]});
  const context=await browser.newContext({viewport:{width:1536,height:900},reducedMotion:"no-preference"});
  await context.addCookies([{name:"sb-127-auth-token",value:cookie.split("=").slice(1).join("="),domain:"127.0.0.1",path:"/"}]);
  await context.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:")?route.continue():route.abort());
  const page=await context.newPage();
  page.on("pageerror",error=>log+="\nBROWSER "+error.message);
  await page.goto("http://127.0.0.1:54322/admin/inventory",{waitUntil:"domcontentloaded"});
  await page.locator('[data-skeleton="inventory-card"]').first().waitFor({timeout:8000}).catch(error=>{throw new Error("inventory skeleton missing: "+error.message);});
  await page.getByRole("heading",{name:"Stone 1",exact:true}).waitFor();
  // Two columns at this viewport: every row shares the tallest card and the footer is anchored.
  await page.locator("[data-admin-stone]").nth(9).waitFor();
  await page.waitForTimeout(500);
  const cardMetrics=await page.locator("[data-admin-stone]").evaluateAll(cards=>cards.map(card=>{const r=card.getBoundingClientRect(),footer=card.lastElementChild.getBoundingClientRect();return {height:r.height,footerInset:r.bottom-footer.bottom};}));
  assert.ok(cardMetrics.every(c=>Math.abs(c.height-cardMetrics[0].height)<1),"all multi-column admin cards share a common height");
  assert.ok(cardMetrics.every(c=>Math.abs(c.footerInset-cardMetrics[0].footerInset)<1),"admin card actions anchor at bottom");

  const aside=page.locator("aside").first();
  await aside.evaluate(el=>el.dataset.skeletonTest="persistent");
  const sidebar=await aside.boundingBox();
  const countPage=offset=>records.filter(row=>row.path==="/rest/v1/catalogue_entries"&&row.params?.offset===String(offset)&&row.params?.limit==="10").length;
  for(let i=0;i<30&&countPage(10)===0;i++)await wait(30);
  assert.equal(countPage(10),1,"next page prefetch started exactly once");
  const next=page.getByRole("button",{name:"Next page",exact:true});
  const prev=page.getByRole("button",{name:"Previous page",exact:true});
  const paginationRect=await next.boundingBox();
  const start=Date.now();await next.click();
  await page.locator('[data-skeleton="inventory-card"]').first().waitFor({timeout:8000}).catch(error=>{throw new Error("next-page skeleton missing: "+error.message);});
  assert.ok(await prev.isVisible()&&await next.isVisible(),"pagination unmounted during load");
  assert.equal(await page.getByRole("button",{name:"Page 2",exact:true}).getAttribute("aria-current"),"page");
  assert.equal((await next.boundingBox()).y,paginationRect.y,"pagination shifted during page loading");
  await page.getByRole("heading",{name:"Stone 11",exact:true}).waitFor();
  assert.equal(countPage(10),1,"prefetch was duplicated");
  const uncachedDelay=Date.now()-start;
  const cachedStart=Date.now();await prev.click();await page.getByRole("heading",{name:"Stone 1",exact:true}).waitFor();
  const cacheDelay=Date.now()-cachedStart;assert.equal(countPage(0),1,"back navigation refetched cached page");
  await next.click();await page.getByRole("heading",{name:"Stone 11",exact:true}).waitFor();assert.equal(countPage(10),1);
  // Rapid next/prev/next must finish with page 3 (never a stale second-page result).
  await next.click();await prev.click();await next.click();
  await page.getByRole("heading",{name:"Stone 21",exact:true}).waitFor();
  assert.equal(await page.getByRole("heading",{name:"Stone 11",exact:true}).count(),0);
  assert.equal(countPage(20),1,"rapid adjacent navigation duplicated next-page prefetch");
  await page.waitForTimeout(100);
  const evidence={page2Network:countPage(10),page3Network:countPage(20),uncachedDelay,cacheDelay};
  console.log("Pagination evidence",JSON.stringify(evidence));
  await page.setViewportSize({width:390,height:844});
  const toolbar=page.locator("[data-inventory-toolbar]");
  const toolbarBox=await toolbar.boundingBox();
  const searchBox=await toolbar.getByRole("textbox",{name:"Search stones by serial number or text"}).boundingBox();
  const filterBox=await toolbar.getByRole("button",{name:"Filter",exact:true}).boundingBox();
  const newBox=await toolbar.getByRole("button",{name:"New entry",exact:true}).boundingBox();
  assert.ok(toolbarBox.height<=56,"mobile inventory toolbar stays a single compact row");
  assert.ok(searchBox.width>filterBox.width&&searchBox.width>newBox.width,"search occupies most of the toolbar");
  assert.ok(filterBox.width>=44&&filterBox.height>=44&&newBox.height>=44,"mobile inventory actions remain easy to tap");
  await toolbar.getByRole("button",{name:"Filter",exact:true}).click();
  await toolbar.getByRole("button",{name:"Apply",exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"filter opens without horizontal overflow");
  await toolbar.getByRole("button",{name:"Filter",exact:true}).click();
  const mobilePager=page.getByRole("navigation",{name:"Catalogue pagination"});
  await mobilePager.waitFor();
  const mobileBox=await mobilePager.boundingBox();
  assert.ok(mobileBox.height<=60&&mobileBox.x+mobileBox.width<=390,"phone pagination is a compact single row");
  const mobileJump=mobilePager.getByRole("button",{name:/Jump to page/});
  await mobileJump.click();
  await mobilePager.getByRole("textbox",{name:"Go to page"}).waitFor();
  assert.ok((await mobilePager.boundingBox()).height>mobileBox.height,"page jump expands on demand");
  await mobileJump.click();
  assert.ok((await mobilePager.boundingBox()).height<=60);
  for(const name of ["Previous page","Next page"]){
    const box=await mobilePager.getByRole("button",{name,exact:true}).boundingBox();assert.ok(box.width>=44&&box.height>=44,"mobile touch targets remain comfortable");
  }
  await page.setViewportSize({width:1536,height:900});
  await page.waitForTimeout(200);
  async function go(label,route,ready){
    await aside.getByRole("button",{name:label,exact:true}).click();
    const skeleton=page.locator(`[data-route-skeleton="${route}"]`).first();
    // A prefetched route can swap directly into its own content-shaped skeleton.
    // Observe the placeholder atomically, so a short-lived route skeleton cannot
    // disappear between waitFor and getAttribute.
    await page.waitForFunction(route=>{
      const root=document.querySelector("main");
      const routeSkeleton=root?.querySelector(`[data-route-skeleton="${route}"]`);
      const pageSkeleton=root?.querySelector("[data-skeleton]");
      return !!routeSkeleton||!!pageSkeleton;
    },route);
    const observation=await page.evaluate(route=>{
      const node=document.querySelector(`main [data-route-skeleton="${route}"]`);
      return node?{busy:node.getAttribute("aria-busy"),spinners:node.querySelectorAll(".animate-spin").length}:null;
    },route);
    if(observation){assert.equal(observation.busy,"true");assert.equal(observation.spinners,0);}
    assert.deepEqual(await aside.boundingBox(),sidebar);
    await ready();
    await skeleton.waitFor({state:"detached"});
    assert.equal(await page.locator("main [inert]").count(),0);
    assert.equal(await aside.getAttribute("data-skeleton-test"),"persistent");
  }
  await go("Tags","tags",()=>page.getByText("New Group",{exact:true}).waitFor());
  await go("Messages","messages",()=>page.getByText("Fixture Customer",{exact:true}).waitFor());
  await go("Settings","settings",()=>page.getByText("New Email App Password (leave blank to keep existing)").waitFor());
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(300);
  const mobileHeader=page.locator("[data-admin-topbar]");
  const headerBefore=await mobileHeader.boundingBox();
  const settingsScroll=page.locator("[data-settings-scroll]");
  assert.ok(headerBefore.height>=72,"mobile navigation never shrinks under long email settings");
  assert.ok(await settingsScroll.evaluate(el=>el.scrollHeight>el.clientHeight),"long email settings scroll internally");
  assert.ok(await page.locator('[aria-label="Settings sections"]').evaluate(el=>el.scrollWidth<=el.clientWidth+1),"settings selector does not overflow");
  assert.ok(await page.locator('[aria-label="Settings sections"] button').evaluateAll(buttons=>buttons.every(b=>b.getBoundingClientRect().height>=44)),"all settings tabs remain touch-friendly");
  await settingsScroll.evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.deepEqual(await mobileHeader.boundingBox(),headerBefore,"email settings scroll never moves the header");
  await page.getByRole("button",{name:"Login sessions",exact:true}).click();
  await page.locator('[data-skeleton="sessions"]').waitFor();
  await page.getByText("This device",{exact:true}).waitFor();
  await page.locator('[data-skeleton="sessions"]').waitFor({state:"detached"});
  assert.deepEqual(await mobileHeader.boundingBox(),headerBefore,"long login sessions never shrink the header");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"mobile Settings has no horizontal overflow");
  await page.setViewportSize({width:1536,height:900});
  await page.waitForTimeout(200);

  // Returning to a cached route may resolve before the skeleton can be read;
  // do not require a fleeting skeleton on instant navigation.
  await aside.getByRole("button",{name:"Catalogue",exact:true}).click();
  await page.getByRole("heading",{name:"Stone 1",exact:true}).waitFor();
  await page.locator('[data-route-skeleton="inventory"]').waitFor({state:"detached"});
  assert.equal(await page.locator("main [inert]").count(),0);
  assert.deepEqual(await aside.boundingBox(),sidebar);
  assert.equal(await aside.getAttribute("data-skeleton-test"),"persistent");
  await page.goto("http://127.0.0.1:54322/admin/inventory?page=1&recent=550e8400-e29b-41d4-a716-446655441000");
  const savedCard=page.locator("article").filter({has:page.getByText("Just saved",{exact:true})});
  await savedCard.waitFor();assert.equal(await savedCard.count(),1);
  await savedCard.getByRole("heading",{name:"Stone 1",exact:true}).waitFor();
  await page.getByText("Just saved",{exact:true}).waitFor({state:"detached",timeout:9000});
  assert.equal(new URL(page.url()).searchParams.get("recent"),null);
  assert.equal(new URL(page.url()).searchParams.get("page"),"1");
  // Reduced motion: loading shapes remain but shimmer and transform are disabled.
  const reduced=await browser.newContext({viewport:{width:1280,height:820},reducedMotion:"reduce"});
  await reduced.addCookies([{name:"sb-127-auth-token",value:cookie.split("=").slice(1).join("="),domain:"127.0.0.1",path:"/"}]);
  await reduced.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:")?route.continue():route.abort());
  const rp=await reduced.newPage();await rp.goto("http://127.0.0.1:54322/admin/messages");
  await rp.getByText("Fixture Customer",{exact:true}).waitFor();await rp.locator("aside").first().getByRole("button",{name:"Tags",exact:true}).click();
  const rs=rp.locator('[data-route-skeleton="tags"]').first();await rs.waitFor();
  await rp.waitForFunction(()=>[...document.querySelectorAll('[data-route-skeleton="tags"] span[aria-hidden="true"]')].some(el=>el.isConnected&&getComputedStyle(el).animationName==="none"),{},{timeout:3000});
  await rp.getByText("New Group",{exact:true}).waitFor();assert.equal(await rp.locator("main [inert]").count(),0);
  // Public catalogue uses content-shaped skeletons and an explicit retry rather than indefinite shimmer.
  failPublic=true;const publicPage=await context.newPage();await publicPage.goto("http://127.0.0.1:54322/catalogue");
  await publicPage.locator('[data-skeleton="public-stone"]').first().waitFor();
  await publicPage.getByRole("alert").filter({hasText:"temporarily unavailable"}).waitFor();
  assert.equal(await publicPage.locator('[data-skeleton="public-stone"]').count(),0);
  failPublic=false;await publicPage.getByRole("button",{name:"Retry",exact:true}).click();
  await publicPage.locator('[data-skeleton="public-stone"]').first().waitFor();
  await publicPage.getByText("Stone 1",{exact:true}).waitFor();
  // Authorization is still exercised by each network request, and revoked sessions fail closed.
  active=false;const denied=await fetch("http://127.0.0.1:54322/api/admin/sessions/current",{headers:{cookie}});
  assert.equal(denied.status,403);
  console.log("Loading and pagination evidence",JSON.stringify(evidence));
 }catch(error){throw new Error(`Fixture failed: ${error.message}\n${log}`);}
 finally{if(browser)await browser.close();app.kill("SIGTERM");fixture.close();}
});
