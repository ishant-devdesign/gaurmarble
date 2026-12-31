// Actual protected editor pages, local auth fixture, browser API and image mocks.
// No real storage, database, email or public network calls occur.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import sharp from "sharp";
const fixturePort=Number(process.env.GAUR_FIXTURE_PORT||54321), appPort=Number(process.env.GAUR_TEST_PORT||54322);
const origin=`http://127.0.0.1:${appPort}`, dbOrigin=`http://127.0.0.1:${fixturePort}`;
const userId="550e8400-e29b-41d4-a716-446655440000",sessionId="550e8400-e29b-41d4-a716-446655440099";
const editId="550e8400-e29b-41d4-a716-446655440010",newId="550e8400-e29b-41d4-a716-446655440011";
const email="fixture@example.invalid",user={id:userId,aud:"authenticated",role:"authenticated",email,created_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{}};
const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
const token=`${encode({alg:"HS256",typ:"JWT"})}.${encode({sub:userId,email,session_id:sessionId,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})}.ZHVtbXk`;
const auth={access_token:token,refresh_token:"dummy",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user};
const authRequests=[];
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,dbOrigin);const send=(data,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(data));};
 if(url.pathname==="/auth/v1/user")return send(user);
 if(url.pathname==="/auth/v1/verify"||url.pathname==="/auth/v1/token")return send(auth);
 if(url.pathname==="/rest/v1/rpc/gaur_record_admin_session"){let raw="";for await(const chunk of req)raw+=chunk;const body=JSON.parse(raw);authRequests.push(body);return send(body.p_session_id===sessionId&&body.p_user_id===userId);}
 if(url.pathname==="/rest/v1/admin_owners")return send([]);
 if(url.pathname==="/rest/v1/admin_emails")return send({id:userId});
 return send({error:"Unexpected fixture request"},404);
});
const tags=[
 {id:"group-color",name:"Color",icon:"tag",tags:[{id:"beige",name:"Beige"}]},
 {id:"group-material",name:"Stone Type",icon:"tag",tags:[{id:"marble",name:"Marble"},{id:"onyx",name:"Onyx"}]},
 {id:"group-finish",name:"Finish",icon:"tag",tags:[{id:"polished",name:"Polished"}]},
 {id:"group-thickness",name:"Thickness",icon:"tag",tags:[{id:"thick",name:"20 mm"}]},
 {id:"group-pattern",name:"Pattern",icon:"tag",tags:[{id:"uniform",name:"Uniform"}]},
].map(group=>({...group,slug:group.id,is_system:true,tags:group.tags.map(t=>({...t,slug:t.id}))}));
const stored="https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/catalogue-images/catalogue/entry/current.jpg";
const other="https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/catalogue-images/catalogue/other/photo.jpg";
const existing={id:editId,name:"Mango",serial_number:"MANGO-01",description:"Original manual description",image_url:stored,status:"published"};
const refEntries=[{...existing,tags:[]},{...existing,id:"duplicate-url",name:"Same URL other identifier",tags:[]},{id:"other",name:"Reference beige slab",serial_number:"REF-01",image_url:other,tags:[{id:"marble",name:"Marble",group:{name:"Stone Type"}}]}];

test("existing and new editors: guided answers/skip, visual suggestions, save rejection and genuine success", {timeout:180000}, async()=>{
 fixture.listen(fixturePort,"127.0.0.1");await once(fixture,"listening");
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.GAUR_DEV?"dev":"start","-H","127.0.0.1","-p",String(appPort)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:dbOrigin,NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
 const browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,ignoreDefaultArgs:["--disable-dev-shm-usage"],args:["--no-sandbox","--disable-background-networking","--disable-gpu"]});
 const png=await sharp({create:{width:500,height:500,channels:3,background:{r:199,g:174,b:146}}}).png().toBuffer();
 const changes=[];let firstUpdateError=true;const remoteReads=[];
 try{
  for(let i=0;i<120;i++){try{if((await fetch(origin+"/favicon.ico")).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
  async function context(reducedMotion){
   const ctx=await browser.newContext({viewport:{width:1360,height:950},reducedMotion});
   await ctx.addCookies([{name:"sb-127-auth-token",value:"base64-"+encode(auth),domain:"127.0.0.1",path:"/"}]);
   await ctx.route("**/*",async route=>{
    const request=route.request(), url=new URL(request.url()), path=url.pathname;
    const answer=(data,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
    if(url.href===stored||url.href===other){
      remoteReads.push({url:url.href,method:request.method(),body:request.postData()});
      return route.fulfill({status:200,headers:{"content-type":"image/png","access-control-allow-origin":"*"},body:png});
    }
    if(url.origin!==origin)return route.abort();
    if(path==="/api/admin/sessions/current")return answer({valid:true});
    if(path==="/api/admin/sessions")return answer({role:"admin",sessions:[]});
    if(path==="/api/admin/messages/unread-count")return answer({count:0});
    if(path==="/api/tags/list")return answer({groups:tags});
    if(path==="/api/catalogue/list")return answer({entries:refEntries,total:refEntries.length});
    if(path===`/api/admin/catalogue/${editId}`)return answer({entry:existing,tagIds:["onyx","polished","thick"]});
    if(path==="/api/admin/catalogue/check-serial")return answer({exists:false});
    if(path==="/api/admin/catalogue/list")return answer({entries:[{...existing,tags:[]}],totalCount:1,totalPages:1});
    if(path.startsWith("/api/admin/catalogue/")&&request.method()==="POST"){
      const stage=path.split("/").at(-1);let data;try{data=request.postDataJSON();}catch{data=null;}
      changes.push({stage,data});
      if(stage==="update"&&firstUpdateError){firstUpdateError=false;return answer({error:"fixture save rejection"},500);}
      if(stage==="update")return answer({entry:{id:data.entryId}});
      if(stage==="draft")return answer({draft:{id:newId}});
      if(stage==="image")return answer({imageUrl:stored});
      if(stage==="tags"||stage==="publish")return answer({success:true});
    }
    return route.continue();
   });
   const page=await ctx.newPage();
   page.on("pageerror",error=>logs+="\nBROWSER: "+error.message);
   return {ctx,page};
  }

  const edit=await context("no-preference");
  const p=edit.page;
  await p.goto(origin+`/admin/entry/${editId}/edit`);
  await p.getByLabel("Name",{exact:true}).fill("Mango Marble");
  await p.getByRole("button",{name:"Analyse current photo",exact:true}).click({timeout:30000});
  const guide=p.getByRole("dialog",{name:"Quick stone details"});
  await guide.waitFor();
  await guide.getByRole("heading",{name:/Confirm or change the stone type/}).waitFor();
  assert.match(await guide.getByText(/Currently selected: Onyx/).textContent(),/Onyx/);
  await guide.getByRole("button",{name:"Marble",exact:true}).click();
  await guide.getByRole("button",{name:"Continue"}).click();
  await guide.getByRole("heading",{name:/Which colour/}).waitFor();
  assert.equal(await guide.getByText("Question 2 of 2",{exact:true}).count(),1);
  await guide.getByRole("button",{name:"Beige",exact:true}).click();
  await guide.getByLabel("Optional notes for the public description").fill("Confirmed by owner.");
  await guide.getByRole("button",{name:"Review draft"}).click();
  await guide.getByRole("heading",{name:"Review the draft"}).waitFor();
  console.log("Edit guided answer entered; review opened");
  assert.equal(await guide.getByRole("textbox",{name:"Draft title",exact:true}).inputValue(),"Mango Marble");
  const description=await guide.getByRole("textbox",{name:"Draft description",exact:true}).inputValue();
  assert.match(description,/beige/);assert.match(description,/Confirmed by owner/);assert.match(description,/Mango Marble/);assert.doesNotMatch(description,/onyx/i);
  await guide.getByRole("button",{name:"Apply reviewed answers"}).click();
  console.log("Applied reviewed answers");
  await guide.waitFor({state:"hidden"});
  assert.equal(await p.getByLabel("Name",{exact:true}).inputValue(),"Mango Marble");
  assert.equal(await p.getByLabel("Description",{exact:true}).inputValue(),description);
  await p.getByRole("heading",{name:"Suggested tags",exact:true}).waitFor();
  await p.getByText("Reference beige slab",{exact:true}).waitFor();
  assert.equal(await p.getByText("Same URL other identifier",{exact:true}).count(),0);
  assert.equal(await p.getByRole("button",{name:"Apply suggested tag Marble"}).count(),0);
  await p.getByRole("checkbox",{name:"Include Uniform in suggested tags"}).uncheck();
  assert.ok(await p.getByRole("button",{name:/Apply all suggested tags/}).isDisabled());
  await p.getByRole("checkbox",{name:"Include Uniform in suggested tags"}).check();
  await p.getByRole("button",{name:/Apply all suggested tags/}).click();
  await p.getByRole("button",{name:"Remove suggested tag Uniform"}).waitFor();
  await p.getByRole("button",{name:"Remove suggested tag Uniform"}).click();
  await p.getByRole("button",{name:"Apply suggested tag Uniform"}).waitFor();
  await p.getByRole("button",{name:"Apply suggested tag Uniform"}).click();
  assert.equal(changes.length,0,"photo analysis and guide must not write");
  console.log("Visual suggestions reviewed without writes");
  await p.getByRole("button",{name:"Next",exact:true}).click();
  await p.getByText("Step 2 of 3 · Classification",{exact:true}).waitFor();
  assert.ok(await p.getByRole("button",{name:"Save changes",exact:true}).isDisabled(),"changed tags require explicit confirmation");
  await p.getByRole("checkbox",{name:/I reviewed and confirm/}).check();
  await p.getByRole("button",{name:"Save changes",exact:true}).click();
  await p.getByText("Could not complete saving.",{exact:false}).waitFor();
  assert.equal(await p.locator("[data-catalogue-success]").count(),0);
  assert.deepEqual(changes.map(c=>c.stage),["update"]);
  await p.getByRole("button",{name:"OK",exact:true}).click();
  console.log("Rejected save confirmed no success animation");
  await p.evaluate(()=>{window.__savedAnimation=[];new MutationObserver(()=>{
    const e=document.querySelector("[data-catalogue-success]");
    if(e&&!window.__savedAnimation.length){const start=performance.now();const frame=()=>{if(e.isConnected&&performance.now()-start<750){window.__savedAnimation.push({elapsed:performance.now()-start,transform:getComputedStyle(e).transform,opacity:getComputedStyle(e).opacity});requestAnimationFrame(frame);}};requestAnimationFrame(frame);}
  }).observe(document.body,{subtree:true,childList:true});});
  await p.getByRole("button",{name:"Save changes",exact:true}).click();
  await p.getByRole("button",{name:"Done",exact:true}).waitFor();
  await p.waitForTimeout(1000);
  assert.ok(p.url().endsWith("/edit"),"saved confirmation remains until Done");
  assert.equal(await p.locator("[data-catalogue-success]").count(),1);
  await p.evaluate(()=>{window.__savedAnimation=[];const e=document.querySelector("[data-catalogue-success]");const start=performance.now();const frame=()=>{if(e?.isConnected&&performance.now()-start<900){window.__savedAnimation.push({elapsed:performance.now()-start,transform:getComputedStyle(e).transform,opacity:getComputedStyle(e).opacity});requestAnimationFrame(frame);}};requestAnimationFrame(frame);});
  await p.getByRole("button",{name:"Done",exact:true}).click();
  await p.waitForURL(`**/admin/inventory?recent=${editId}`,{timeout:30000});
  assert.deepEqual(changes.slice(1).map(c=>c.stage),["update","tags","publish"]);
  assert.ok(changes.find(c=>c.stage==="tags").data.tagIds.includes("beige"));
  assert.ok(changes.find(c=>c.stage==="tags").data.tagIds.includes("uniform"));
  assert.ok(changes.find(c=>c.stage==="tags").data.tagIds.includes("marble"));
  assert.ok(!changes.find(c=>c.stage==="tags").data.tagIds.includes("onyx"));
  const frames=await p.evaluate(()=>window.__savedAnimation??[]);
  assert.ok(frames.length>2,"actual success preview motion visible before navigation");
  assert.ok(frames.some(f=>f.transform.includes("matrix3d")),"3D tilt/depth must be visible");
  await edit.ctx.close();
  console.log("Edit success animation passed");

  const create=await context("reduce");
  const n=create.page;
  await n.goto(origin+"/admin/entry/new");
  await n.getByLabel("Serial Number",{exact:true}).fill("TEST-NEW");
  await n.locator('input[type="file"]').first().setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:png});
  await n.getByRole("button",{name:"Save",exact:true}).click();
  await n.getByRole("button",{name:"Suggest from photo",exact:true}).click();
  const newGuide=n.getByRole("dialog",{name:"Quick stone details"});
  await newGuide.waitFor();
  assert.equal(await newGuide.getByText("Question 1 of 4",{exact:true}).count(),1);
  await newGuide.getByRole("button",{name:"Skip all",exact:true}).click();
  await newGuide.waitFor({state:"hidden"});
  await n.getByLabel("Name",{exact:true}).fill("Manual stone");
  await n.getByLabel("Description",{exact:true}).fill("Manual description");
  await n.getByRole("button",{name:"Next",exact:true}).click();
  for(const name of ["Beige","Marble","Polished","20 mm"])await n.getByRole("button",{name,exact:true}).click();
  assert.ok(await n.getByRole("button",{name:"Publish entry",exact:true}).isDisabled());
  await n.getByRole("checkbox",{name:/I reviewed and confirm/}).check();
  const start=changes.length;
  await n.getByRole("button",{name:"Publish entry",exact:true}).click();
  await n.getByRole("button",{name:"Done",exact:true}).waitFor();
  await n.waitForTimeout(800);
  assert.ok(n.url().endsWith("/new"),"reduced motion also waits for Done");
  await n.getByRole("button",{name:"Done",exact:true}).click();
  await n.waitForURL(`**/admin/inventory?recent=${newId}`,{timeout:30000});
  assert.deepEqual(changes.slice(start).map(c=>c.stage),["draft","image","tags","publish"]);
  assert.ok(remoteReads.every(r=>r.method==="GET"&&r.body===null));
  assert.ok(authRequests.some(r=>r.p_session_id===sessionId));
  await create.ctx.close();
  console.log("Passed real edit and new entry: stored image, self-exclusion, guided answer and skip, bulk/individual tags, confirmation, rejected save, 3D success, reduced-motion publish; all network mocked.");
 }catch(error){throw new Error(`Photo workflow fixture failed: ${error.message}\n${logs}`);}
 finally{await browser.close();app.kill("SIGTERM");fixture.closeAllConnections();fixture.close();}
});
