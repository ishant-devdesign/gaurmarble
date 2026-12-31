// Public catalogue and quote UI; all requests intercepted. No actual messages sent.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const port=process.env.GAUR_PUBLIC_TEST_PORT||"54322";
const origin=`http://127.0.0.1:${port}`;
const image="https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/catalogue-images/fixture.png";
const entries=Array.from({length:6},(_,i)=>({id:`550e8400-e29b-41d4-a716-44665544000${i}`,serial_number:`STONE-${i+1}`,name:`Stone ${i+1}`,description:i===1?"Longer stone description with extra details. ".repeat(10):"Short description",image_url:image,tags:[{id:"stone",name:"Marble",group:{icon:"tag",name:"Stone Type"}}]}));
test("equal public cards, photo-flight, persisted shortlist drawer and authenticated-free quote submission from mobile",{timeout:120000},async()=>{
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
 const browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-background-networking","--disable-gpu"]});
 const requests=[];
 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j/YoAAAAASUVORK5CYII=","base64");
 try{
  for(let i=0;i<100;i++){try{if((await fetch(origin+"/favicon.ico")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:"no-preference"});
  await ctx.route("**/*",async route=>{
    const request=route.request(),url=new URL(request.url());
    const answer=(data,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
    if(url.href===image)return route.fulfill({status:200,contentType:"image/png",body:png});
    if(url.origin!==origin)return route.abort();
    if(url.pathname==="/api/catalogue/list")return answer({entries,total:entries.length});
    if(url.pathname==="/api/tags/list")return answer({groups:[]});
    if(url.pathname==="/api/contact"){requests.push(request.postDataJSON());return answer(requests.length===1?{error:"Fixture failure"}:{success:true},requests.length===1?503:200);}
    return route.continue();
  });
  const p=await ctx.newPage();p.on("pageerror",e=>logs+="\nBROWSER: "+e.message);
  await p.goto(origin+"/catalogue");
  const consent=p.getByRole("button",{name:"Necessary only"});await consent.waitFor({timeout:10000});await consent.click();
  const cards=p.locator("[data-public-stone]");await cards.nth(5).waitFor();
  await cards.first().scrollIntoViewIfNeeded();await p.waitForTimeout(450);
  const rects=await cards.evaluateAll(elements=>elements.map(e=>({height:e.getBoundingClientRect().height,cardBottom:e.getBoundingClientRect().bottom,buttonBottom:e.querySelector("button").getBoundingClientRect().bottom,buttonLeft:e.querySelector("button").getBoundingClientRect().left,left:e.getBoundingClientRect().left})));
  assert.ok(rects.every(r=>Math.abs(r.height-rects[0].height)<1),"all rows share a common height despite different descriptions");
  assert.ok(rects.every(r=>Math.abs((r.cardBottom-r.buttonBottom)-(rects[0].cardBottom-rects[0].buttonBottom))<1),"shortlist actions bottom aligned");
  assert.ok(rects.every(r=>Math.abs((r.buttonLeft-r.left)-(rects[0].buttonLeft-rects[0].left))<1),"bottom actions left aligned");
  const add=cards.first().getByRole("button",{name:"Add to shortlist"});
  await add.scrollIntoViewIfNeeded();
  await p.evaluate(()=>{
    const rect=e=>{const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height};};
    window.flightEvidence={frames:[],pulse:false};
    document.addEventListener("click",event=>{
      const card=event.target.closest("[data-public-stone]");
      if(!card||!event.target.closest("button"))return;
      window.flightEvidence.source=rect(card.querySelector("img"));
    },{capture:true,once:true});
    const observer=new MutationObserver(()=>{
      const artwork=document.querySelector("[data-shortlist-flight]");
      if(!artwork)return;
      observer.disconnect();
      function collect(){
        const a=document.querySelector("[data-shortlist-flight]"),target=document.getElementById("stone-shortlist-trigger");
        if(a){
          window.flightEvidence.frames.push({...rect(a),opacity:Number(getComputedStyle(a).opacity),arrived:a.hasAttribute("data-shortlist-flight-arrived"),target:rect(target)});
          requestAnimationFrame(collect);
        }else{
          window.flightEvidence.pulse=target.getAnimations().some(animation=>animation.effect?.getKeyframes().some(key=>key.boxShadow));
        }
      }
      collect();
    });observer.observe(document.body,{childList:true});
  });
  await add.click();
  await p.locator("[data-shortlist-flight]").waitFor();
  // Arrival is intentionally brief. Verify captured animation frames, not a transient locator poll.
  await p.waitForFunction(()=>window.flightEvidence.frames.some(frame=>frame.arrived));
  await p.locator("[data-shortlist-flight]").waitFor({state:"detached"});
  await p.waitForFunction(()=>window.flightEvidence.pulse);
  const flight=await p.evaluate(()=>window.flightEvidence);
  const start=flight.frames[0],end=flight.frames.find(frame=>frame.arrived);
  assert.ok(flight.frames.length>5,"visible flight spans multiple frames");
  assert.ok(Math.hypot(start.x-flight.source.x,start.y-flight.source.y)<4,"flight starts at actual card image");
  assert.ok(Math.abs(start.w-flight.source.w)<4&&Math.abs(start.h-flight.source.h)<4,"whole initial image is preserved");
  assert.ok(flight.frames.every(frame=>frame.opacity>.95),"image stays visible until arrival");
  assert.ok(end&&Math.hypot(end.x-end.target.x,end.y-end.target.y)<2,"image arrives at exact current floating button centre");
  assert.ok(end.w>=20&&end.h>=20,"arrival is visible rather than a tiny disappearing dot");
  assert.ok(flight.frames.some(frame=>{const dx=end.x-start.x,dy=end.y-start.y;const lineY=start.y+(frame.x-start.x)*dy/(dx||1);return Math.abs(frame.y-lineY)>15;}),"flight follows an arc instead of a straight translate");
  assert.ok(flight.pulse,"arrival triggers a payoff pulse");
  await cards.nth(1).getByRole("button",{name:"Add to shortlist"}).click();
  const trigger=p.getByRole("button",{name:"Open stone shortlist, 2 selected"});await trigger.waitFor();
  const shortlistY=(await trigger.boundingBox()).y;const top=p.getByRole("button",{name:"Scroll to top"});await top.waitFor();assert.ok(shortlistY<(await top.boundingBox()).y);
  await trigger.click();const dialog=p.getByRole("dialog",{name:/Stone shortlist/});await dialog.waitFor();
  await dialog.getByText("Stone 1",{exact:true}).waitFor();await dialog.getByText("Stone 2",{exact:true}).waitFor();
  await dialog.getByLabel("Quantity or dimensions (optional)").first().fill("2 slabs");
  await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
  await p.reload();await p.getByRole("button",{name:"Open stone shortlist, 2 selected"}).click();
  await dialog.waitFor();assert.equal(await dialog.getByLabel("Quantity or dimensions (optional)").first().inputValue(),"2 slabs");
  await dialog.getByRole("button",{name:"Remove Stone 2"}).click();await dialog.getByRole("button",{name:"Send Inquiry"}).click();
  await dialog.getByLabel("Your name").fill("Test fixture");
  await dialog.getByLabel("Email address").fill("test@example.invalid");
  await dialog.getByRole("button",{name:"Send Inquiry"}).click();
  await dialog.getByRole("alert").filter({hasText:"Fixture failure"}).waitFor();
  assert.equal(await dialog.getByLabel("Your name").inputValue(),"Test fixture");
  await dialog.getByRole("button",{name:"Send Inquiry"}).click();await dialog.getByText("Inquiry received.",{exact:true}).waitFor();
  assert.equal(requests.length,2);assert.equal(requests[0].requestId,requests[1].requestId);assert.equal(requests[1].items.length,1);assert.equal(requests[1].items[0].quantity,"2 slabs");
  await dialog.getByRole("button",{name:"Done"}).click();await dialog.waitFor({state:"hidden"});await p.getByRole("button",{name:"Open stone shortlist, 0 selected"}).waitFor();
  await p.setViewportSize({width:390,height:844});await p.emulateMedia({reducedMotion:"reduce"});
  await cards.first().getByRole("button",{name:"Add to shortlist"}).click();
  assert.equal(await p.locator("[data-shortlist-flight]").count(),0);
  await p.getByRole("button",{name:"Open stone shortlist, 1 selected"}).click();await dialog.waitFor();
  const box=await dialog.locator("section").boundingBox();assert.ok(box.x>=0&&box.x+box.width<=390&&box.height<=844);
  await dialog.getByRole("button",{name:"Send Inquiry"}).click();await dialog.getByLabel("Your name").waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,"no horizontal overflow on phone");
  await ctx.close();console.log("Verified equal cards and anchored buttons, image-flight, mobile drawer, persisted selection, retry idempotency, reduced motion; no live messages.");
 }catch(error){throw Error(`Fixture failed: ${error.message}\n${logs}`);}
 finally{await browser.close();app.kill("SIGTERM");}
});
