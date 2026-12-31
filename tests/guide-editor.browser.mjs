// Run against the integrated Next build, with synthetic authentication and a
// loopback Supabase stub. Does not use a real account, storage or database.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
const fixturePort=Number(process.env.GAUR_FIXTURE_PORT||54321),appPort=Number(process.env.GAUR_TEST_PORT||54322);
const origin=`http://127.0.0.1:${appPort}`,dbOrigin=`http://127.0.0.1:${fixturePort}`;
const userId="550e8400-e29b-41d4-a716-446655440000",sessionId="550e8400-e29b-41d4-a716-446655440099",guideId="550e8400-e29b-41d4-a716-446655440100";
const email="fixture@example.invalid",user={id:userId,aud:"authenticated",role:"authenticated",email,created_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{}};
const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
const token=`${encode({alg:"HS256",typ:"JWT"})}.${encode({sub:userId,email,session_id:sessionId,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})}.ZHVtbXk`;
const auth={access_token:token,refresh_token:"dummy",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user};
let saved=null,rejectNext=false,sequence=0;
const records=[];
const fixture=createServer(async(req,res)=>{
  const url=new URL(req.url,dbOrigin);
  const send=(data,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(data));};
  if(url.pathname==="/auth/v1/user")return send(user);
  if(url.pathname==="/auth/v1/verify"||url.pathname==="/auth/v1/token")return send(auth);
  if(url.pathname==="/rest/v1/admin_device_unlock")return send([]);
 if(url.pathname==="/rest/v1/rpc/gaur_record_admin_session"){
    let raw="";for await(const chunk of req)raw+=chunk;
    const body=JSON.parse(raw);return send(body.p_session_id===sessionId&&body.p_user_id===userId);
  }
  if(url.pathname==="/rest/v1/admin_owners")return send([]);
  if(url.pathname==="/rest/v1/admin_emails")return send({id:userId});
  if(url.pathname==="/rest/v1/guides"){
    if(!saved)return send([]);
    if(url.searchParams.has("id")&&url.searchParams.get("id")!==`eq.${saved.id}`)return send([]);
    if(url.searchParams.has("updated_at")&&url.searchParams.get("updated_at")!==`eq.${saved.updated_at}`)return send([]);
    if(url.searchParams.has("status")&&url.searchParams.get("status")!==`eq.${saved.status}`)return send([]);
    return send([saved]);
  }
  if(url.pathname==="/rest/v1/catalogue_entries")return send([]);
  if(url.pathname==="/storage/v1/object/list/guide-images")return send([]);
  if(url.pathname==="/rest/v1/rpc/gaur_save_guide"){
    let raw="";for await(const chunk of req)raw+=chunk;
    const body=JSON.parse(raw);records.push(body);
    if(body.p_session_id!==sessionId||body.p_user_id!==userId||body.p_email!==email)return send({code:"42501",message:"Wrong actor"},403);
    if(rejectNext){rejectNext=false;return send(null);}
    if(body.p_id&&(!saved||body.p_expected_updated_at!==saved.updated_at))return send(null);
    const timestamp=new Date(Date.UTC(2026,11,31,10,0,sequence++)).toISOString(),doc=body.p_document;
    saved={id:guideId,title:doc.title,slug:doc.slug,excerpt:doc.excerpt,category:doc.category,status:doc.status,
      blocks:doc.blocks,cover:doc.cover,sources:doc.sources,related_slugs:doc.relatedSlugs,
      published_at:saved?.published_at??(doc.status==="published"?timestamp:null),updated_at:timestamp};
    return send(saved);
  }
  return send({error:"Unexpected fixture path",path:url.pathname},404);
});
test("guide studio phone flow: real protected API, native blocks, preview, explicit publication, stale save and unpublish", {timeout:150000},async()=>{
  fixture.listen(fixturePort,"127.0.0.1");await once(fixture,"listening");
  const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.GAUR_DEV?"dev":"start","-H","127.0.0.1","-p",String(appPort)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:dbOrigin,NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
  let logs="";app.stdout.on("data",chunk=>logs+=chunk);app.stderr.on("data",chunk=>logs+=chunk);
  const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
  const browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-background-networking","--disable-gpu"]});
  try{
    for(let i=0;i<120;i++){try{if((await fetch(origin+"/favicon.ico")).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
    const unauth=await fetch(origin+"/api/admin/guides");assert.equal(unauth.status,401);
    const cookie="sb-127-auth-token=base64-"+encode(auth);
    const cross=await fetch(origin+"/api/admin/guides",{method:"POST",headers:{cookie,"content-type":"application/json","origin":"https://evil.invalid"},body:JSON.stringify({action:"save"})});
    assert.equal(cross.status,403);
    assert.equal(records.length,0);
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:"reduce"});
    await context.addCookies([{name:"sb-127-auth-token",value:cookie.split("=").slice(1).join("="),domain:"127.0.0.1",path:"/"}]);
    let uploadRequests=0;
    await context.route("**/*",async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname==="/api/admin/guides/media/upload"){
        uploadRequests++;
        assert.equal(req.method(),"POST");
        assert.equal(req.headers()["x-gaur-media-consent"],"public-image");
        assert.equal(req.headers()["content-type"],"image/png");
        return route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Fixture upload unavailable"})});
      }
      return route.continue();
    });
    const page=await context.newPage();page.on("pageerror",error=>logs+="\nBROWSER: "+error.message);
    page.on("response",async res=>{if(res.url().endsWith("/api/admin/guides")&&res.request().method()==="POST")logs+=`\nSAVE ${res.status()}: ${await res.text()}`;});
    await page.goto(origin+"/admin/guides");
    await page.getByRole("heading",{name:"Guide Studio",exact:true}).waitFor({timeout:30000});
    const statusSelect=page.getByRole("combobox",{name:"Filter guide status",exact:true});
    await statusSelect.waitFor();
    assert.equal(await statusSelect.evaluate(el=>el.tagName),"SELECT");
    assert.notEqual(await statusSelect.evaluate(el=>getComputedStyle(el).appearance),"auto");
    await page.getByRole("button",{name:"New guide",exact:true}).click();
    await page.getByLabel("Title",{exact:true}).fill("Fixture Stone Guide");
    assert.equal(await page.getByLabel("URL slug",{exact:true}).inputValue(),"fixture-stone-guide");
    await page.getByLabel("Excerpt",{exact:true}).fill("A useful guide");
    await page.getByLabel("Category",{exact:true}).fill("Material selection");
    console.log("Guide fields and generated slug ready");
    await page.getByLabel("Paragraph",{exact:true}).fill("Local fixture article, no production data.");
    const select=page.getByLabel("Block type",{exact:true});
    assert.equal(await select.evaluate(el=>el.tagName),"SELECT");
    assert.notEqual(await select.evaluate(el=>getComputedStyle(el).appearance),"auto");
    await select.focus();
    assert.equal(await select.evaluate(el=>el===document.activeElement),true);
    await select.selectOption("checklist");
    assert.equal(await select.inputValue(),"checklist");
    await page.getByRole("button",{name:"Add block",exact:true}).click();
    await page.getByLabel("Checklist item 1",{exact:true}).fill("Check the slab");
    await page.getByRole("button",{name:"Move block 2 up",exact:true}).click();
    console.log("Block added and reordered");
    await page.getByRole("button",{name:"Add cover",exact:true}).click();
    await page.getByRole("button",{name:"Choose cover",exact:true}).click();
    const media=page.getByRole("dialog",{name:"Choose an approved photo"});
    await media.waitFor();
    await media.getByLabel("Choose image file").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from("fixture image bytes")});
    assert.equal(await media.getByRole("button",{name:"Upload & use photo"}).isDisabled(),true);
    await media.getByRole("checkbox",{name:/I own or may publish/}).check();
    await media.getByRole("button",{name:"Upload & use photo"}).click();
    await media.getByText("Fixture upload unavailable",{exact:true}).waitFor();
    assert.equal(uploadRequests,1);
    await media.getByRole("button",{name:"Dark stone",exact:true}).click();
    await media.waitFor({state:"hidden"});
    console.log("Media consent and failure verified");
    await page.getByRole("button",{name:"Preview",exact:true}).click();
    await page.getByText("Private preview",{exact:true}).waitFor();
    await page.getByRole("heading",{name:"Fixture Stone Guide",exact:true}).waitFor();
    await page.getByText("Check the slab",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Phone",exact:true}).click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);
    await page.setViewportSize({width:320,height:720});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);
    await page.getByRole("button",{name:"Save draft",exact:true}).click();
    await page.getByText("Draft saved. It is not public.",{exact:true}).waitFor();
    console.log("Draft saved from phone preview");
    assert.equal(saved.status,"draft");
    assert.equal(saved.blocks[0].type,"checklist");
    assert.equal(saved.cover.src,"/legacy-dark-marble.webp");
    await page.getByRole("button",{name:"Publish",exact:true}).click();
    const publish=page.getByRole("dialog",{name:"Publish this guide?"});
    await publish.waitFor();await publish.getByRole("button",{name:"Confirm",exact:true}).click();
    await page.getByText("Guide published. Changes are live.",{exact:true}).waitFor();
    console.log("Explicit publish verified");
    assert.equal(saved.status,"published");
    assert.equal(await page.getByRole("link",{name:"View live"}).getAttribute("href"),"/guides/fixture-stone-guide");
    await page.getByRole("button",{name:"Write",exact:true}).click();
    assert.equal(await page.getByLabel("URL slug",{exact:true}).getAttribute("readonly"),"");
    await page.getByLabel("Title",{exact:true}).fill("Unsaved changes");
    rejectNext=true;
    await page.getByRole("button",{name:"Save live changes",exact:true}).click();
    await page.getByRole("dialog",{name:"Save changes to the live guide?"}).getByRole("button",{name:"Confirm",exact:true}).click();
    await page.getByText(/This guide has changed in another tab/).waitFor();
    assert.equal(saved.title,"Fixture Stone Guide");
    await page.getByRole("button",{name:"Unpublish",exact:true}).click();
    const unpublish=page.getByRole("dialog",{name:"Unpublish this guide?"});await unpublish.waitFor();
    await unpublish.getByRole("button",{name:"Unpublish",exact:true}).click();
    await page.getByText("Guide unpublished. Its saved content remains a private draft.",{exact:true}).waitFor();
    assert.equal(saved.status,"draft");assert.equal(saved.title,"Fixture Stone Guide");
    assert.ok(saved.published_at);
    assert.ok(records.every(record=>record.p_session_id===sessionId&&record.p_user_id===userId));
    await context.close();
  }catch(error){throw new Error(`Guide editor browser fixture: ${error.message}\n${logs}`);}
  finally{await browser.close();app.kill("SIGTERM");fixture.closeAllConnections();fixture.close();}
});
