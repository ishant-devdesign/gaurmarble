// Run against a local test build with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321.
// The fixture only accepts read-only queries and never uses real company data.
import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
const port=process.env.GAUR_SEO_TEST_PORT||"54322";
const origin="http://127.0.0.1:"+port;
const id="550e8400-e29b-41d4-a716-446655440001";
const draft="550e8400-e29b-41d4-a716-446655440002";
const row={id,serial_number:"QA-M12",name:"Fixture White Marble",description:"Fixture dark veins.",image_url:"/og-image.jpg",catalogue_entry_gallery:{photo_urls:["/og-image.jpg","/image-placeholder.svg"]},updated_at:"2026-01-01T00:00:00Z",entry_tags:[{tags:{id:"tag",name:"White",tag_groups:{name:"Color",icon:"palette"}}}]};

test("public catalogue HTML and canonical published stone detail work without JavaScript; drafts do not leak",{timeout:120000},async()=>{
 const calls=[];
 const fixture=createServer((req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1");
  calls.push([req.method,url.pathname,url.searchParams.get("status")]);
  res.setHeader("Content-Type","application/json");
  if(req.method!=="GET"||url.pathname!=="/rest/v1/catalogue_entries"||url.searchParams.get("status")!=="eq.published"){res.statusCode=403;res.end(JSON.stringify({message:"Expected published GET only"}));return;}
  const selected=url.searchParams.get("id");
  const rows=selected&&selected!=="eq."+id?[]:[row];
  res.setHeader("Content-Range",rows.length?"0-0/1":"*/0");
  res.end(JSON.stringify(rows));
 });
 await new Promise((resolve,reject)=>fixture.listen(54321,"127.0.0.1",resolve).once("error",reject));
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 try{
  for(let i=0;i<100;i++){try{if((await fetch(origin+"/favicon.ico")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const catalogue=await fetch(origin+"/catalogue");assert.equal(catalogue.status,200);
  const html=await catalogue.text();assert.match(html,/Fixture White Marble/);assert.match(html,new RegExp('href="/catalogue/stone/'+id+'"'));
  const detail=await fetch(origin+"/catalogue/stone/"+id);assert.equal(detail.status,200);
  const page=await detail.text();assert.match(page,/<h1[^>]*>Fixture White Marble<\/h1>/);assert.match(page,/Fixture dark veins\./);
  assert.match(page,new RegExp('rel="canonical" href="https://gaurmarble.com/catalogue/stone/'+id+'"'));
  assert.match(page,/"@type":"Product"/);assert.match(page,/"image":\["\/og-image.jpg","\/image-placeholder.svg"\]/);assert.match(page,/"@type":"BreadcrumbList"/);
  assert.doesNotMatch(page,/"(offers|aggregateRating|review)":/);
  const gone=await fetch(origin+"/catalogue/stone/"+draft);assert.equal(gone.status,404);assert.doesNotMatch(await gone.text(),/Fixture White Marble/);
  const malformed=await fetch(origin+"/catalogue/stone/not-an-id");assert.equal(malformed.status,404);
  const search=await fetch(origin+"/catalogue?q=marble");const searchHtml=await search.text();assert.match(searchHtml,/name="robots" content="noindex, follow"/);
  assert.ok(page.includes('href="/catalogue?stone='+id+'"'));
  if(process.env.GAUR_PLAYWRIGHT_MODULE){
    const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
    const browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-background-networking"]});
    try{
      const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
      await ctx.route("**/*",r=>{
        const u=new URL(r.request().url());
        if(u.origin!==origin)return r.abort();
        if(u.pathname==="/api/tags/list")return r.fulfill({status:200,contentType:"application/json",body:'{"groups":[]}'});
        if(u.pathname==="/api/catalogue/list")return r.fulfill({status:200,contentType:"application/json",body:'{"entries":[],"total":0}'});
        return r.continue();
      });
      const p=await ctx.newPage();await p.goto(origin+"/catalogue/stone/"+id);
      const consent=p.getByRole("button",{name:"Necessary only"});await consent.waitFor({timeout:10000});await consent.click();
      const viewer=p.getByRole("region",{name:"Fixture White Marble photo gallery"});
      await viewer.getByRole("button",{name:"Show photo 2",exact:true}).click();
      await viewer.getByRole("img",{name:"Fixture White Marble additional view 2",exact:true}).waitFor();
      await viewer.getByRole("button",{name:"Next photo",exact:true}).click();
      await viewer.getByRole("img",{name:"Fixture White Marble stone surface",exact:true}).waitFor();
      await p.getByRole("link",{name:"Shortlist and inquire"}).click();
      const drawer=p.getByRole("dialog",{name:/Stone shortlist/});await drawer.waitFor();
      await drawer.getByText("Fixture White Marble",{exact:true}).waitFor();
      assert.equal(await drawer.getByText("Fixture White Marble",{exact:true}).count(),1);
      await p.waitForFunction(()=>!new URL(location.href).searchParams.has("stone"));
      await drawer.getByRole("button",{name:"Close shortlist"}).click();await drawer.waitFor({state:"hidden"});
      await p.reload();await p.getByRole("button",{name:"Open stone shortlist, 1 selected"}).waitFor();
      await p.evaluate(()=>localStorage.setItem("gaur-stone-shortlist-v1",JSON.stringify(Array.from({length:20},(_,i)=>({id:`550e8400-e29b-41d4-a716-44665544${String(i+200).padStart(4,"0")}`,name:`Existing ${i+1}`,serial_number:`EX-${i+1}`})))));
      await p.goto(origin+"/catalogue/stone/"+id);
      await p.getByRole("link",{name:"Shortlist and inquire"}).click();
      await drawer.waitFor();
      await drawer.getByRole("alert").filter({hasText:"shortlist is full"}).waitFor();
      assert.ok(await drawer.getByRole("button",{name:"Send Inquiry"}).isDisabled());
      await drawer.getByRole("button",{name:"Remove Existing 1",exact:true}).click();
      await drawer.getByRole("button",{name:"Add requested stone"}).click();
      await drawer.getByText("Fixture White Marble",{exact:true}).waitFor();
      assert.ok(await drawer.getByRole("button",{name:"Send Inquiry"}).isEnabled());
      await drawer.getByRole("button",{name:"Close shortlist"}).click();
      await p.goto(origin+"/catalogue?stone="+draft);
      await drawer.getByRole("alert").filter({hasText:"requested stone is no longer available"}).waitFor();
      await ctx.close();
    }finally{await browser.close();}
  }
  assert.ok(calls.every(([method,,status])=>method==="GET"&&status==="eq.published"));
 }catch(error){throw Error(error.message+"\n"+logs);}
 finally{app.kill("SIGTERM");await new Promise(resolve=>fixture.close(resolve));}
});
