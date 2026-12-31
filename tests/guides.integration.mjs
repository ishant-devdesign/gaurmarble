// Run on local production fixture build. No real Supabase, Gmail or Google requests.
import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {seedGuides} from "../lib/guides/seed.ts";
const origin="http://127.0.0.1:54322";
const id="550e8400-e29b-41d4-a716-446655440001";
const stone={id,serial_number:"QA-100",name:"Fixture Stone",description:"Fixture",image_url:null,updated_at:"2026-12-31T00:00:00Z",entry_tags:[]};
const guides=seedGuides.map((g,i)=>({id:`550e8400-e29b-41d4-a716-44665544010${i}`,slug:g.slug,title:g.title,excerpt:g.excerpt,category:g.category,blocks:g.blocks,cover:g.cover,sources:g.sources,related_slugs:g.relatedSlugs,published_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T00:00:00Z",status:"published"}));
test("guide list, detail and sitemap are crawlable; public reader rejects draft queries; contact info is correct",{timeout:120000},async()=>{
 const requests=[];
 const fixture=createServer((req,res)=>{
  const u=new URL(req.url,"http://127.0.0.1");requests.push({method:req.method,path:u.pathname,status:u.searchParams.get("status"),select:u.searchParams.get("select"),slug:u.searchParams.get("slug")});
  res.setHeader("Content-Type","application/json");
  if(req.method!=="GET"||u.searchParams.get("status")!=="eq.published"){res.statusCode=403;res.end(JSON.stringify({message:"Fixture rejected non-published read"}));return;}
  if(u.pathname==="/rest/v1/guides"){
    const slug=u.searchParams.get("slug");
    const filtered=slug?.startsWith("eq.")?guides.filter(g=>g.slug===slug.slice(3)):guides;
    const fields=u.searchParams.get("select").split(",");
    res.end(JSON.stringify(filtered.map(g=>Object.fromEntries(fields.map(field=>[field,g[field]])))));return;
  }
  if(u.pathname==="/rest/v1/catalogue_entries"){res.setHeader("Content-Range","0-0/1");res.end(JSON.stringify([stone]));return;}
  res.statusCode=404;res.end("{}");
 });
 await new Promise((resolve,reject)=>fixture.listen(54321,"127.0.0.1",resolve).once("error",reject));
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 try{
  for(let i=0;i<100;i++){try{if((await fetch(origin+"/favicon.ico")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const listing=await fetch(origin+"/guides");assert.equal(listing.status,200);const list=await listing.text();
  for(const g of guides)assert.match(list,new RegExp(`href="/guides/${g.slug}"`));
  const detail=await fetch(origin+"/guides/marble-vs-granite");assert.equal(detail.status,200);const page=await detail.text();
  assert.match(page,/rel="canonical" href="https:\/\/gaurmarble.com\/guides\/marble-vs-granite"/);
  assert.match(page,/"@type":"Article"/);assert.match(page,/Where each material makes sense/);assert.match(page,/marble-vs-granite\.webp/);
  const missing=await fetch(origin+"/guides/unpublished-test");assert.equal(missing.status,404);
  const contact=await fetch(origin+"/contact");assert.equal(contact.status,200);const contactHtml=await contact.text();
  assert.match(contactHtml,/marblegaur@gmail\.com/);assert.doesNotMatch(contactHtml,/marble_gaur@gmail\.com/);assert.match(contactHtml,/ChIJnUTdcxXdDDkRD6h_xTVaZJI/);
  const sitemap=await fetch(origin+"/sitemap.xml");assert.equal(sitemap.status,200);const xml=await sitemap.text();
  for(const g of guides)assert.match(xml,new RegExp(`<loc>https://gaurmarble.com/guides/${g.slug}</loc>`));
  for(const url of ["/catalogue/stone/"+id,"/contact","/privacy","/catalogue-information"])assert.ok(xml.includes("<loc>https://gaurmarble.com"+url+"</loc>"),url);
  assert.ok(requests.every(r=>r.method==="GET"&&r.status==="eq.published"));
  const guideReads=requests.filter(r=>r.path==="/rest/v1/guides");
  assert.ok(guideReads.some(r=>!r.slug&&!r.select.includes("blocks")),"index/sitemap read summary fields only");
  assert.ok(guideReads.some(r=>r.slug==="eq.marble-vs-granite"&&r.select.includes("blocks")),"detail read exact slug with body");
  assert.ok(guideReads.some(r=>r.slug?.startsWith("in.")&&!r.select.includes("blocks")),"related guides read summary fields only");
  assert.ok(guideReads.every(r=>!r.select.includes("blocks")||r.slug?.startsWith("eq.")),"no full-body scan");
  console.log("Indexable published guides, stone sitemap and business contact verified without JavaScript; no real data accessed.");
 }catch(error){throw Error(error.message+"\n"+logs);}
 finally{app.kill("SIGTERM");await new Promise(resolve=>fixture.close(resolve));}
});
