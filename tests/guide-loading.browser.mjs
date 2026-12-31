// Local production fixture only. Run after build with loopback Supabase environment.
import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {seedGuides} from "../lib/guides/seed.ts";
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const base="http://127.0.0.1:54322";
const guides=seedGuides.map((g,i)=>({id:String(i),slug:g.slug,title:g.title,excerpt:g.excerpt,category:g.category,blocks:g.blocks,cover:g.cover,sources:g.sources,related_slugs:g.relatedSlugs,published_at:"2026-12-30T00:00:00Z",updated_at:"2026-12-31T00:00:00Z",status:"published"}));
test("guide list skeleton and related cards stream on delayed reads; correct 404 and mobile layout", {skip:!process.env.GAUR_PLAYWRIGHT_MODULE,timeout:120000},async()=>{
 let unavailable=false;const queries=[];
 const fixture=createServer(async(req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1");
  res.setHeader("Content-Type","application/json");
  if(url.pathname!=="/rest/v1/guides"||url.searchParams.get("status")!=="eq.published"){res.statusCode=404;return res.end("{}");}
  const slug=url.searchParams.get("slug");queries.push(slug);await wait(slug?.startsWith("eq.")?900:3200);
  if(unavailable&&!slug){res.statusCode=503;return res.end('{"message":"Fixture failure"}');}
  if(unavailable&&slug?.startsWith("in.")){res.statusCode=503;return res.end('{"message":"Related fixture failure"}');}
  const fields=url.searchParams.get("select").split(",");
  const rows=slug?.startsWith("eq.")?guides.filter(g=>g.slug===slug.slice(3)):guides;
  res.end(JSON.stringify(rows.map(g=>Object.fromEntries(fields.map(field=>[field,g[field]])))));
 });
 fixture.listen(54321,"127.0.0.1");await once(fixture,"listening");
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let log="",browser;
 app.stdout.on("data",value=>log+=value);app.stderr.on("data",value=>log+=value);
 try{
  for(let i=0;i<100;i++){try{if((await fetch(base+"/favicon.ico")).ok)break;}catch{}await wait(200);}
  const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
  browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox"]});
  for(const preferences of ["no-preference","reduce"]){
   const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:preferences});
   await context.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:")?route.continue():route.abort());
   const page=await context.newPage();
   // Capture the actual streamed skeleton whenever it appears, before a fast
   // hydration/reveal can detach it between consecutive locator operations.
   await page.addInitScript(()=>{
    const capture=()=>{
     const grid=document.querySelector('[data-skeleton="guide-grid"]');
     const shimmer=grid?.querySelector("span[aria-hidden=true]");
     if(grid&&shimmer&&grid.getBoundingClientRect().height>0){
      window.guideSkeletonEvidence={busy:grid.getAttribute("aria-busy"),spinner:!!grid.querySelector(".animate-spin"),animation:getComputedStyle(shimmer).animationName};
     }
    };
    new MutationObserver(()=>requestAnimationFrame(capture)).observe(document,{subtree:true,childList:true});
    document.addEventListener("DOMContentLoaded",capture);
   });
   await page.goto(base+"/guides",{waitUntil:"commit"});
   const skeleton=page.locator('[data-skeleton="guide-grid"]');
   await page.waitForFunction(()=>window.guideSkeletonEvidence,{},{timeout:8000});
   const evidence=await page.evaluate(()=>window.guideSkeletonEvidence);
   assert.equal(evidence.busy,"true");
   assert.equal(evidence.spinner,false);
   if(preferences==="reduce")assert.equal(evidence.animation,"none");
   await page.getByRole("heading",{name:"Before you choose stone."}).waitFor();
   await page.getByRole("heading",{name:guides[0].title,exact:true}).waitFor();
   await skeleton.waitFor({state:"detached"});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
   await page.getByRole("link",{name:new RegExp(guides[0].title.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"))}).click();
   await page.getByRole("heading",{name:guides[0].title,exact:true}).waitFor();
   await page.getByRole("heading",{name:"Where each material makes sense"}).waitFor();
   const article=page.locator("article");
   assert.equal(await article.locator("header h1").count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
   await page.getByRole("heading",{name:"Continue reading"}).waitFor();
   await page.locator('[data-skeleton="related-guides"]').waitFor({state:"detached"});
   const missing=await page.goto(base+"/guides/does-not-exist");assert.equal(missing.status(),404);
   await context.close();
  }
  const context=await browser.newContext({viewport:{width:1536,height:900},reducedMotion:"reduce"});
  const page=await context.newPage();unavailable=true;
  await page.goto(base+"/guides",{waitUntil:"domcontentloaded"});
  await page.getByText("The guides are temporarily unavailable. Please try again.").waitFor();
  await page.getByRole("link",{name:"Retry",exact:true}).waitFor();
  await page.goto(base+"/guides/marble-vs-granite",{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:guides[0].title,exact:true}).waitFor();
  await page.locator('[data-skeleton="related-guides"]').waitFor({state:"detached"});
  assert.equal(await page.getByRole("heading",{name:"Where each material makes sense"}).count(),1);
  assert.ok(queries.some(query=>query?.startsWith("eq.")));
  console.log("Guide loading, reduced motion, mobile width, unavailable list/related reads and 404 verified.");
 }catch(error){throw Error(error.message+"\n"+log);}
 finally{await browser?.close();app.kill("SIGTERM");await new Promise(resolve=>fixture.close(resolve));}
});
