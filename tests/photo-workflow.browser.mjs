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
 if(url.pathname==="/rest/v1/admin_device_unlock")return send([]);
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
 {id:"group-application",name:"Application",icon:"tag",tags:[{id:"floor",name:"Flooring"},{id:"wall",name:"Wall cladding"}]},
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
 const secondPng=await sharp({create:{width:480,height:510,channels:3,background:{r:214,g:202,b:190}}}).png().toBuffer();
 const changes=[];const materialRequests=[];let firstUpdateError=true;let uploadSequence=0;const remoteReads=[];
 try{
  for(let i=0;i<120;i++){try{if((await fetch(origin+"/favicon.ico")).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
  async function context(reducedMotion,mobile=false){
   const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1360,height:950},reducedMotion,...(mobile?{isMobile:true,hasTouch:true,deviceScaleFactor:1}:{})});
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
    if(path==="/api/admin/catalogue/material-search"){
      materialRequests.push({body:request.postData(),consent:request.headers()["x-gaur-material-consent"]});
      return answer({results:[{id:1,title:"Fixture Marble",snippet:"Marble is used in flooring and wall cladding.",href:"https://en.wikipedia.org/?curid=1"}]});
    }
    if(path.startsWith("/api/admin/catalogue/")&&request.method()==="POST"){
      const stage=path.split("/").at(-1);let data;try{data=request.postDataJSON();}catch{data=null;}
      changes.push({stage,data});
      if(stage==="update"&&firstUpdateError){firstUpdateError=false;return answer({error:"fixture save rejection"},500);}
      if(stage==="update")return answer({entry:{id:data.entryId}});
      if(stage==="draft")return answer({draft:{id:newId}});
      if(stage==="image")return answer({imageUrl:stored});
      if(stage==="upload")return answer({imageUrl:stored.replace("current.jpg",`gallery-fixture-${++uploadSequence}.jpg`)});
      if(stage==="gallery")return answer({success:true,photoUrls:data.photoUrls,imageUrl:data.photoUrls[0]});
      if(stage==="tags"||stage==="publish")return answer({success:true});
    }
    return route.continue();
   });
   const page=await ctx.newPage();
   page.on("pageerror",error=>logs+="\nBROWSER: "+error.message);
   return {ctx,page};
  }

  if(!process.env.GAUR_MOBILE_ONLY){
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
  assert.equal(await guide.getByText("Question 2 of 3",{exact:true}).count(),1);
  await guide.getByRole("button",{name:"Beige",exact:true}).click();
  await guide.getByRole("button",{name:"Continue"}).click();
  await guide.getByRole("heading",{name:/Where is this stone intended/}).waitFor();
  await guide.getByRole("button",{name:"Flooring",exact:true}).click();
  await guide.getByRole("button",{name:"Wall cladding",exact:true}).click();
  assert.equal(await guide.getByRole("button",{name:"Flooring",exact:true}).getAttribute("aria-pressed"),"true");
  await guide.getByLabel("Optional notes for the public description").fill("Confirmed by owner.");
  await guide.getByRole("button",{name:"Review draft"}).click();
  await guide.getByRole("heading",{name:"Review the draft"}).waitFor();
  console.log("Edit guided answer entered; review opened");
  assert.equal(await guide.getByRole("textbox",{name:"Draft title",exact:true}).inputValue(),"Mango Marble");
  const reference=guide.getByRole("region",{name:"Material reference"});
  await reference.waitFor();
  assert.ok(await reference.getByRole("button",{name:"Include general material note in draft"}).isDisabled());
  assert.equal(await reference.getByRole("link",{name:"Natural Stone Institute"}).getAttribute("href"),"https://www.naturalstoneinstitute.org/designprofessionals/varieties/marble/");
  await reference.getByRole("checkbox",{name:/I reviewed the source/}).check();
  await reference.getByRole("button",{name:"Include general material note in draft"}).click();
  const description=await guide.getByRole("textbox",{name:"Draft description",exact:true}).inputValue();
  assert.match(description,/Natural Stone Institute/);assert.match(description,/flooring and wall cladding/);assert.match(description,/beige/i);assert.match(description,/Confirmed by owner/);assert.match(description,/Mango Marble/);assert.doesNotMatch(description,/onyx/i);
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
  const search=p.getByRole("region",{name:"Stone name reference search"});
  assert.equal(await search.getByRole("button",{name:"Search stone name"}).isDisabled(),true);
  await search.getByRole("checkbox",{name:/Only this stone name/}).check();
  await search.getByRole("button",{name:"Search stone name"}).click();
  await search.getByRole("link",{name:"Fixture Marble"}).waitFor();
  await search.getByRole("button",{name:"Review this reference"}).click();
  assert.ok(await search.getByRole("button",{name:"Apply my reviewed research"}).isDisabled());
  assert.deepEqual(materialRequests,[{body:"Mango Marble",consent:"search-stone-name"}]);
  assert.equal(changes.length,0,"photo analysis, name research and guide must not write");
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
  await n.locator('input[type="file"]').first().setInputFiles([{name:"fixture.png",mimeType:"image/png",buffer:png},{name:"second.png",mimeType:"image/png",buffer:secondPng}]);
  const cropDialog=n.getByRole("dialog",{name:"Adjust your photo"});
  await cropDialog.getByText("1 more photo to review.",{exact:false}).waitFor();
  await cropDialog.getByRole("button",{name:"Save",exact:true}).click();
  await cropDialog.getByText("1 more photo to review.",{exact:false}).waitFor({state:"hidden"});
  await cropDialog.getByRole("button",{name:"Save",exact:true}).click();
  await cropDialog.waitFor({state:"hidden"});
  const gallery=n.getByRole("region",{name:"Stone gallery"});
  await gallery.getByText("2 of 6",{exact:true}).waitFor();
  const secondThumb=await gallery.getByRole("img",{name:"Stone photo 2"}).getAttribute("src");
  await gallery.getByRole("button",{name:"Use photo 2 as card photo",exact:true}).click();
  assert.equal(await gallery.getByRole("img",{name:"Stone photo 1"}).getAttribute("src"),secondThumb);
  assert.equal(changes.filter(change=>change.stage==="upload").length,0,"choosing and starring photos stays local");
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
  assert.deepEqual(changes.slice(start).map(c=>c.stage),["draft","upload","upload","gallery","tags","publish"]);
  const gallerySave=changes.slice(start).find(change=>change.stage==="gallery").data;
  assert.equal(gallerySave.photoUrls.length,2);assert.match(gallerySave.photoUrls[0],/gallery-fixture-1.jpg$/);
  assert.ok(remoteReads.every(r=>r.method==="GET"&&r.body===null));
  assert.ok(authRequests.some(r=>r.p_session_id===sessionId));
  await create.ctx.close();
  console.log("Passed real edit and new entry: stored image, self-exclusion, guided answer and skip, bulk/individual tags, confirmation, rejected save, 3D success, reduced-motion publish; all network mocked.");
  }

  const mobile=await context("reduce",true);
  const phone=mobile.page;
  await phone.goto(origin+"/admin/entry/new");
  await phone.locator("[data-mobile-entry-shell]").waitFor();
  // A 320px phone and an on-screen keyboard-height viewport must retain
  // touch controls and a reachable action row without horizontal scrolling.
  const touchSize=async locator=>{
    const bounds=await locator.boundingBox();assert.ok(bounds&&bounds.height>=43,`Touch target too small: ${JSON.stringify(bounds)}`);
  };
  await touchSize(phone.getByRole("button",{name:"Take photo",exact:true}));
  await touchSize(phone.getByRole("button",{name:"Choose photo from gallery",exact:true}));
  assert.equal(await phone.locator('input[type="file"][capture="environment"]').count(),1);
  const noHorizontal=()=>phone.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2);
  await phone.setViewportSize({width:320,height:720});
  assert.ok(await noHorizontal());
  await phone.setViewportSize({width:390,height:844});
  await phone.locator('input[type="file"]').first().setInputFiles({name:"phone.png",mimeType:"image/png",buffer:png});
  const crop=phone.getByRole("dialog",{name:"Adjust your photo"});
  await crop.waitFor();
  await touchSize(crop.getByRole("button",{name:"Use photo",exact:true}));
  assert.ok(!await crop.locator("#advanced-photo-tools").isVisible());
  await crop.getByRole("button",{name:"Show editing tools",exact:true}).click();
  assert.ok(await crop.locator("#advanced-photo-tools").isVisible());
  await crop.getByRole("button",{name:"Hide editing tools",exact:true}).click();
  await crop.getByRole("button",{name:"Use photo",exact:true}).click();
  await crop.waitFor({state:"hidden"});
  await phone.getByRole("button",{name:"Suggest from photo",exact:true}).click();
  const phoneGuide=phone.getByRole("dialog",{name:"Quick stone details"});
  await phoneGuide.waitFor();
  await touchSize(phoneGuide.getByRole("button",{name:"Enter known name",exact:true}));
  await phoneGuide.getByRole("button",{name:"Skip all",exact:true}).click();
  await phoneGuide.waitFor({state:"hidden"});
  await phone.getByRole("button",{name:/Review photo suggestions/}).waitFor();
  await phone.getByRole("button",{name:"Enter details manually",exact:true}).click();
  await phone.getByLabel("Serial Number",{exact:true}).fill("PHONE-001");
  await phone.getByLabel("Name",{exact:true}).fill("Phone stone");
  await phone.getByLabel("Description",{exact:true}).fill("Phone description");
  await phone.getByRole("button",{name:"Show preview",exact:true}).click();
  await phone.getByText("Phone stone",{exact:true}).waitFor();
  assert.ok(await phone.locator("#mobile-entry-editor").isHidden());
  await phone.getByRole("button",{name:"Back to editing",exact:true}).click();
  assert.equal(await phone.getByLabel("Name",{exact:true}).inputValue(),"Phone stone");
  assert.equal(await phone.getByLabel("Description",{exact:true}).inputValue(),"Phone description");
  await phone.setViewportSize({width:390,height:520});
  const actions=phone.locator("[data-entry-actions]");
  await actions.waitFor();
  const bounds=await actions.boundingBox();
  assert.ok(bounds&&bounds.y+bounds.height<=520,`Actions outside viewport: ${JSON.stringify(bounds)}`);
  await phone.getByRole("button",{name:"Next",exact:true}).click();
  await phone.getByText("Required details: 0 of 4 selected",{exact:true}).waitFor();
  const groupOrder=await phone.locator('[data-entry-scroll] section[aria-label]').evaluateAll(elements=>elements.filter(element=>element.getBoundingClientRect().width>0).map(element=>element.getAttribute("aria-label")));
  assert.deepEqual(groupOrder.slice(0,4),["Stone Type","Color","Finish","Thickness"]);
  await phone.getByRole("searchbox",{name:"Search available tags"}).fill("Uniform");
  await phone.getByRole("button",{name:"Uniform",exact:true}).click();
  await phone.getByRole("searchbox",{name:"Search available tags"}).fill("");
  for(const name of ["Beige","Marble","Polished","20 mm"]){
    const tag=phone.getByRole("button",{name,exact:true});await touchSize(tag);await tag.click();
  }
  await phone.getByText("Required details: 4 of 4 selected",{exact:true}).waitFor();
  const publish=phone.getByRole("button",{name:"Publish entry",exact:true});
  assert.ok(await publish.isDisabled());
  await phone.getByRole("checkbox",{name:/I reviewed and confirm/}).check();
  const beforePhoneSave=changes.length;
  await publish.click();
  await phone.getByRole("button",{name:"Done",exact:true}).waitFor();
  await phone.getByRole("button",{name:"Done",exact:true}).click();
  await phone.waitForURL(`**/admin/inventory?recent=${newId}`,{timeout:30000});
  assert.deepEqual(changes.slice(beforePhoneSave).map(call=>call.stage),["draft","upload","gallery","tags","publish"]);

  // Existing phone entry is still editable without replacing its image.
  await phone.setViewportSize({width:390,height:844});
  await phone.goto(origin+`/admin/entry/${editId}/edit`);
  await phone.getByRole("button",{name:"Analyse current photo",exact:true}).waitFor();
  await phone.getByRole("button",{name:"Enter details manually",exact:true}).click();
  assert.equal(await phone.getByLabel("Name",{exact:true}).inputValue(),"Mango");
  assert.equal(await phone.getByLabel("Serial Number",{exact:true}).inputValue(),"MANGO-01");
  assert.ok(await phone.getByLabel("Serial Number",{exact:true}).getAttribute("readonly")!==null);
  await mobile.ctx.close();
  console.log("Phone QA passed: touch targets, local crop, optional guide, preserved preview draft, keyboard-height sticky actions, required-first searchable tags and confirmed publish.");

 }catch(error){throw new Error(`Photo workflow fixture failed: ${error.message}\n${logs}`);}
 finally{await browser.close();app.kill("SIGTERM");fixture.closeAllConnections();fixture.close();}
});
