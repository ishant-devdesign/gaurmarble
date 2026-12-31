import test from "node:test";
import assert from "node:assert/strict";
import {
  describePixels, visualSimilarity, colorTagIds, candidateTags, suggestedTitle, descriptionVariant, approvedReferenceUrl, analysePhoto, approvedStoredPhotoUrl, choosePhotoSource, visualAppearance, describePhotoSource, suggestVisualTags, buildPhotoGuideQuestions, buildGuidedDraft, materialConflict,
} from "../lib/catalogue/photo-assist.ts";

function patch(rgb, size = 8) {
  const data = new Uint8ClampedArray(size*size*4);
  for (let i = 0; i < data.length; i += 4) data.set(typeof rgb === "function" ? [...rgb(i/4),255] : [...rgb,255], i);
  return describePixels(data,size,size);
}

test("dominant colour, dark/bright estimate, uniform and textured similarity", () => {
  const black = patch([16,16,16]);
  const white = patch([235,235,235]);
  const grey = patch([120,120,120]);
  const beige = patch([199,174,146]);
  const red = patch([170,40,35]);
  const stripe = patch(i => i%2 ? [240,240,240] : [100,100,100]);
  assert.equal(black.color,"Black");
  assert.equal(white.color,"White");
  assert.equal(grey.color,"Grey");
  assert.equal(beige.color,"Beige");
  assert.equal(red.color,"Red");
  assert.ok(black.lightness < .18);
  assert.ok(white.lightness > .88);
  assert.ok(stripe.edge > grey.edge);
  assert.equal(visualSimilarity(grey,grey),1);
  assert.ok(visualSimilarity(grey,patch([122,122,122])) > visualSimilarity(grey,red));
  assert.ok(visualSimilarity(black,white)<.6);
  assert.equal(suggestedTitle(beige), "Beige stone");
});

const groups = [
  { id: "colors", name: "Colour", tags: [{ id:"grey",name:"Gray" },{ id:"beige",name:"Beige" }] },
  { id: "types", name: "Material", tags: [{ id:"marble",name:"Marble" }] },
  { id: "surface", name: "Finish", tags: [{ id:"polished",name:"Polished" }] },
  { id: "origin", name: "Origin", tags: [{ id:"italy",name:"Italy" }] },
  { id: "application", name: "Application", tags: [{ id:"floor",name:"Flooring" },{ id:"wall",name:"Wall cladding" }] },
  { id: "size", name: "Thickness", tags: [{ id:"thickness",name:"20 mm" }] },
];

test("only actual available color and reviewed reference material/pattern tags; no invented tags", () => {
  const grey = patch([110,110,110]);
  assert.deepEqual(colorTagIds(grey,groups),["grey"]);
  assert.deepEqual(colorTagIds(patch([20,140,40]),groups),[]);
  const tags = ["grey","marble","polished","italy","floor","thickness","not-in-taxonomy"].map(id=>({id,name:id,group:{name:"fixture"}}));
  const result = candidateTags({id:"match",name:"Existing slab",image_url:null,tags},groups);
  assert.deepEqual(result.map(t=>t.id),["grey","marble"]);
});

test("description uses confirmed current title and tags, not reference identity or fabricated facts", () => {
  const text = descriptionVariant("My confirmed slab",["grey","marble","polished","italy","floor","thickness"],groups,0);
  assert.match(text,/My confirmed slab/);
  assert.match(text,/gray tones/);
  assert.match(text,/marble/);
  assert.match(text,/polished finish/);
  assert.match(text,/flooring/i);
  assert.doesNotMatch(text,/Italy|20 mm|premium|durable|catalogue attributes|photograph of|Colour:/i);
  assert.notEqual(text,descriptionVariant("My confirmed slab",["grey","marble","polished","italy","floor","thickness"],groups,1));
  assert.equal(descriptionVariant("",["grey"],groups,0),"");
});

test("reference policy rejects arbitrary URLs, private hosts, unsafe protocols and malformed URL", () => {
  const origin = "https://gaurmarble.com";
  const approved = "https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/catalogue/stone.jpg";
  assert.equal(approvedReferenceUrl(approved,origin),approved);
  assert.equal(approvedReferenceUrl("/images/item.png",origin),origin+"/images/item.png");
  for (const url of ["https://other.example/photo.jpg","https://127.0.0.1/private.jpg","https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/signed/private.jpg","data:image/png;base64,abc","http://gaurmarble.com/images/a.png","/api/contact"]) assert.equal(approvedReferenceUrl(url,origin),null);
});

test("analysis never uploads the selected photo; only GETs approved catalogue data and references, resilient fallback", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const imageBytes = new Uint8ClampedArray(48*48*4);
  for (let i = 0; i < imageBytes.length; i+=4) imageBytes.set([120,120,120,255],i);
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.document = { createElement: () => ({getContext:()=>({fillRect(){},drawImage(){},getImageData:()=>({data:imageBytes})})}) };
  globalThis.window = { location: { origin:"https://gaurmarble.com" } };
  const ref = "https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/catalogue/fixture.jpg";
  globalThis.fetch = async (url,init={}) => {
    requests.push({url,init});
    if (url === "/api/tags/list") return Response.json({groups});
    if (url.startsWith("/api/catalogue/list")) return Response.json({total:3,entries:[
      {id:"one",name:"Known reference",image_url:ref,tags:[{id:"grey",name:"Gray",group:{name:"Colour"}}]},
      {id:"two",name:"Unsafe reference",image_url:"https://unapproved.example/image.jpg",tags:[]},
      {id:"three",name:"No photo",image_url:null,tags:[]},
    ]});
    if (url === ref) return new Response(new Uint8Array([1,2,3]),{headers:{"Content-Type":"image/jpeg"}});
    throw Error("Unexpected request");
  };
  try {
    const photo = new File(["never sent"],"new-photo.jpg",{type:"image/jpeg"});
    const result = await analysePhoto(photo,new AbortController().signal);
    assert.equal(result.descriptor.color,"Grey");
    assert.equal(result.total,3);
    assert.equal(result.compared,1);
    assert.equal(result.matches[0].reference.name,"Known reference");
    assert.equal(result.matches[0].score,1);
    assert.equal(requests.length,3);
    for(const {url,init} of requests) {
      assert.ok(url === ref || url.startsWith("/api/"));
      assert.equal(init.method,undefined);
      assert.equal(init.body,undefined);
      assert.equal(init.referrerPolicy,"no-referrer");
    }
    globalThis.fetch = async () => new Response("",{status:503});
    const fallback = await analysePhoto(photo,new AbortController().signal);
    assert.equal(fallback.descriptor.color,"Grey");
    assert.deepEqual(fallback.matches,[]);
    assert.equal(fallback.warnings.length,2);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.createImageBitmap; delete globalThis.document; delete globalThis.window;
  }
});

test("current saved photo is eligible only from the exact public catalogue bucket; edited file takes precedence", () => {
  const stored = "https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/catalogue-images/catalogue/entry/photo.jpg";
  const edited = new File(["local"],"edited.jpg",{type:"image/jpeg"});
  assert.equal(approvedStoredPhotoUrl(stored),stored);
  assert.equal(choosePhotoSource(null,stored),stored);
  assert.equal(choosePhotoSource(edited,stored),edited);
  for (const href of [
    "https://other.example/photo.jpg",
    "https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/other-bucket/photo.jpg",
    stored+"?token=private",
    stored+"#secret",
    "blob:https://gaurmarble.com/a",
    "/api/contact",
  ]) assert.equal(choosePhotoSource(null,href),null);
});

test("description derives colour, contrast, and directional visual patterns from actual pixel evidence", () => {
  const even = patch([140,140,140]);
  const striped = patch(i=>i%2?[238,238,238]:[65,65,65]);
  const beige = patch([199,174,146]);
  assert.match(visualAppearance(even).contrast,/relatively even/);
  assert.match(visualAppearance(striped).contrast,/pronounced/);
  assert.match(visualAppearance(striped).pattern,/linear pattern/);
  assert.match(visualAppearance(beige).color,/beige/);
  const text=descriptionVariant("Mango",["marble"],groups,0,striped);
  assert.match(text,/Mango/);
  assert.match(text,/white and grey|grey and white/);
  assert.match(text,/light-and-dark contrast/);
  assert.match(text,/linear tonal patterns/i);
  assert.match(text,/marble/);
  assert.doesNotMatch(text,/thickness|origin|Italian|polished|certified|durable/);
  const alternate=descriptionVariant("Mango",["marble"],groups,1,beige);
  assert.match(alternate,/beige/);
  assert.notEqual(alternate,text);
});

test("stored source is fetched GET-only, current entry ID and original URL are excluded even when crop is a different file", async () => {
  const originalFetch=globalThis.fetch;
  const current="https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/catalogue-images/catalogue/entry/current.jpg";
  const other="https://afbsvfbbbllhvtskrpus.supabase.co/storage/v1/object/public/catalogue-images/catalogue/other/photo.jpg";
  const calls=[];
  const imageBytes=new Uint8ClampedArray(48*48*4);
  for(let i=0;i<imageBytes.length;i+=4)imageBytes.set([190,170,141,255],i);
  globalThis.createImageBitmap=async()=>({close(){}});
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},drawImage(){},getImageData:()=>({data:imageBytes})})})};
  globalThis.window={location:{origin:"https://gaurmarble.com"}};
  globalThis.fetch=async(url,init={})=>{
    calls.push({url,init});
    if(url==="/api/tags/list")return Response.json({groups});
    if(url.startsWith("/api/catalogue/list"))return Response.json({total:3,entries:[
      {id:"self",name:"Mango",image_url:current,tags:[]},
      {id:"same-url",name:"Same photo URL",image_url:current,tags:[]},
      {id:"other",name:"Other slab",image_url:other,tags:[]},
    ]});
    if(url===current||url===other)return new Response(new Uint8Array([1,2,3]),{headers:{"Content-Type":"image/jpeg"}});
    throw Error("Unexpected request");
  };
  try {
    const source=choosePhotoSource(null,current);
    const result=await analysePhoto(source,new AbortController().signal,"self",current);
    assert.equal(result.descriptor.color,"Beige");
    assert.deepEqual(result.matches.map(m=>m.reference.id),["other"]);
    assert.equal(calls.filter(c=>c.url===current).length,1,"only read the current image as input, not as a reference");
    const count=calls.length;
    const edited=new File(["local"],"edited.jpg",{type:"image/jpeg"});
    const cropped=await analysePhoto(choosePhotoSource(edited,current),new AbortController().signal,"self",current);
    assert.deepEqual(cropped.matches.map(m=>m.reference.id),["other"]);
    assert.ok(!calls.slice(count).some(c=>c.url===current),"newly edited file must not read stored self image");
    assert.ok(calls.every(({init})=>!init.body&&!init.method&&init.referrerPolicy==="no-referrer"));
    await assert.rejects(()=>describePhotoSource("https://arbitrary.example/image.jpg",new AbortController().signal),/not from approved/);
  }finally{
    globalThis.fetch=originalFetch;
    delete globalThis.createImageBitmap;delete globalThis.document;delete globalThis.window;
  }
});


test("visual tag suggestions only contain measurable existing colour and pattern tags, never material or finish", () => {
  const taxonomy = [...groups, {id:"patterns", name:"Pattern",tags:[
    {id:"striped",name:"Striped"}, {id:"uniform",name:"Uniform"}, {id:"veined",name:"Veined"},
  ]}];
  const striped = patch(i=>i%2?[238,238,238]:[65,65,65]);
  const actual = suggestVisualTags(striped,taxonomy);
  assert.ok(actual.some(tag=>tag.id==="striped"));
  assert.ok(!actual.some(tag=>["marble","polished","italy","thickness","veined","uniform"].includes(tag.id)));
  const even = suggestVisualTags(patch([120,120,120]),taxonomy);
  assert.deepEqual(even.map(tag=>tag.id),["grey","uniform"]);
  assert.ok(even.every(tag=>tag.reason.includes("photo")));
});


test("guide asks at most four uncertain fields, skips confirmed tags and keeps named entries", () => {
  const taxonomy=[...groups];
  const visual=patch([199,174,146]);
  const empty=buildPhotoGuideQuestions("",[],taxonomy,visual);
  assert.equal(empty.length,4);
  assert.equal(empty[0].id,"trade-name");
  assert.ok(empty.every(q=>q.kind==="name"||q.choices.every(c=>taxonomy.some(g=>g.tags.some(t=>t.id===c.id)))));
  const named=buildPhotoGuideQuestions("Mango",["marble","beige"],taxonomy,visual);
  assert.ok(!named.some(q=>["trade-name","types","colors"].includes(q.id)));
  assert.ok(named.some(q=>q.id==="surface"));
  const application=buildPhotoGuideQuestions("Mango",["marble","beige","polished","thickness"],taxonomy,visual);
  assert.equal(application.length,1);assert.equal(application[0].kind,"application");
  assert.equal(buildPhotoGuideQuestions("Mango",["marble","beige","polished","thickness","floor"],taxonomy,visual).length,0);
});

test("only validated existing taxonomy answers become proposed tags; notes and Other stay editable text",()=>{
  const visual=patch(i=>i%2?[235,235,235]:[65,65,65]);
  const questions=buildPhotoGuideQuestions("",[],groups,visual);
  const answer={
    "trade-name":{mode:"other",text:"Verified Mango"},
    types:{mode:"tag",id:"marble"},
    colors:{mode:"tag",id:"unlisted"},
    surface:{mode:"other",text:"Honed, confirmed by supplier"},
  };
  const result=buildGuidedDraft({title:"",selectedTagIds:[],groups,visual,questions,answers:answer,note:"Sample inspected by owner."});
  assert.equal(result.title,"Verified Mango");
  assert.deepEqual(result.tagIds,["marble"]);
  assert.match(result.description,/Verified Mango/);
  assert.match(result.description,/light-and-dark contrast/);
  assert.match(result.description,/Honed, confirmed by supplier/);
  assert.match(result.description,/Sample inspected by owner/);
  assert.doesNotMatch(result.description,/unlisted|Italy|20 mm|Flooring/);
  const skip=buildGuidedDraft({title:"Mango",selectedTagIds:["marble"],groups,visual,questions:buildPhotoGuideQuestions("Mango",["marble"],groups,visual),answers:{surface:{mode:"skip"}}});
  assert.equal(skip.title,"Mango");assert.deepEqual(skip.tagIds,[]);assert.doesNotMatch(skip.description,/Polished/);
});

test("Bridgestone-style catalogue descriptions are natural and shade families resolve to real tags",()=>{
  const taxonomy=[{id:"color",name:"Color",tags:[{id:"light-brown",name:"Light brown"},{id:"camel-brown",name:"Camel Brown"},{id:"yellow",name:"Yellow"},{id:"white",name:"White"}]},{id:"material",name:"Stone Type",tags:[{id:"onyx",name:"Onyx"}]},{id:"finish",name:"Finish",tags:[{id:"matte",name:"Matte"}]}];
  const beige=patch([199,174,146]);
  assert.deepEqual(colorTagIds(beige,taxonomy),["light-brown","camel-brown"]);
  const yellow=patch(i=>i%2?[250,205,45]:[230,210,60]);
  assert.deepEqual(colorTagIds(yellow,taxonomy),["yellow"]);
  for(let v=0;v<3;v++){
    const draft=descriptionVariant("Bridgestone",["yellow","matte","onyx"],taxonomy,v,beige);
    assert.match(draft,/Bridgestone/);assert.match(draft,/onyx/);assert.match(draft,/yellow tones/);assert.match(draft,/matte finish/);
    assert.doesNotMatch(draft,/beige|a onyx|photograph|Catalogue attributes|Color:|Finish:|Stone Type:|premium|durable|Italian/i);
  }
});

test("renamed Mango Marble prompts stone-type confirmation and replaces stale Onyx tag",()=>{
  const taxonomy=groups.map(g=>g.id==="types"?{...g,tags:[...g.tags,{id:"onyx",name:"Onyx"}]}:g);
  const selected=["onyx","grey","polished","thickness"];
  assert.equal(materialConflict("Mango Marble",selected,taxonomy),true);
  assert.equal(materialConflict("Mango",selected,taxonomy),false);
  const questions=buildPhotoGuideQuestions("Mango Marble",selected,taxonomy);
  assert.equal(questions.length,2);
  assert.equal(questions[0].id,"types");
  assert.equal(questions[1].id,"application");
  assert.match(questions[0].detail,/Onyx/);
  for(let i=0;i<3;i++)assert.doesNotMatch(descriptionVariant("Mango Marble",selected,taxonomy,i),/onyx/i);
  const draft=buildGuidedDraft({title:"Mango Marble",selectedTagIds:selected,groups:taxonomy,questions,answers:{types:{mode:"tag",id:"marble"}}});
  assert.deepEqual(draft.tagIds,["marble"]);
  assert.deepEqual(draft.removeTagIds,["onyx"]);
  assert.match(draft.description,/Mango Marble/i);
  assert.equal((draft.description.match(/marble/gi)||[]).length,1);
  assert.doesNotMatch(draft.description,/onyx/i);
  const other=buildGuidedDraft({title:"Mango Marble",selectedTagIds:selected,groups:taxonomy,questions,answers:{types:{mode:"other",text:"Marble"}}});
  assert.deepEqual(other.tagIds,["marble"]);assert.deepEqual(other.removeTagIds,["onyx"]);
  const skipped=buildGuidedDraft({title:"Mango Marble",selectedTagIds:selected,groups:taxonomy,questions,answers:{types:{mode:"skip"}}});
  assert.doesNotMatch(skipped.description,/onyx/i);
  assert.equal(buildPhotoGuideQuestions("Mango",selected,taxonomy,undefined,true)[0].id,"types");
});


test("confirmed optional application answers support multiple existing tags, other text and skip, not image-inferred uses",()=>{
  const selected=["marble","grey","polished","thickness"];
  const questions=buildPhotoGuideQuestions("Mango",selected,groups,patch([120,120,120]));
  assert.deepEqual(questions.map(q=>q.id),["application"]);
  const tagged=buildGuidedDraft({title:"Mango",selectedTagIds:selected,groups,questions,answers:{application:{mode:"tags",ids:["floor","unlisted","wall","italy","floor"]}}});
  assert.deepEqual(tagged.tagIds,["floor","wall"]);
  assert.match(tagged.description,/flooring and wall cladding/);
  assert.doesNotMatch(tagged.description,/italy|unlisted|guaranteed|safe|suitable|slip|waterproof/i);
  const other=buildGuidedDraft({title:"Mango",selectedTagIds:selected,groups,questions,answers:{application:{mode:"other",text:"interior stair risers"}}});
  assert.deepEqual(other.tagIds,[]);assert.deepEqual(other.confirmedApplications,["interior stair risers"]);
  assert.match(other.description,/interior stair risers/);
  const continued=buildGuidedDraft({title:"Mango",selectedTagIds:selected,groups,questions,answers:{application:{mode:"skip"}},previousApplications:other.confirmedApplications,variant:2});
  assert.match(continued.description,/interior stair risers/);
  const replaced=buildGuidedDraft({title:"Mango",selectedTagIds:selected,groups,questions,answers:{application:{mode:"tag",id:"floor"}},previousApplications:other.confirmedApplications});
  assert.match(replaced.description,/flooring/);assert.doesNotMatch(replaced.description,/interior stair risers/);
  assert.deepEqual(replaced.confirmedApplications,[]);
  const skipped=buildGuidedDraft({title:"Mango",selectedTagIds:selected,groups,questions,answers:{application:{mode:"skip"}},visual:patch([199,174,146])});
  assert.doesNotMatch(skipped.description,/flooring|wall cladding|intended project uses|projects involving/i);
  const absent=groups.filter(group=>group.id!=="application");
  const preferred=buildPhotoGuideQuestions("Mango",selected,absent);
  assert.equal(preferred[0].id,"confirmed-application");assert.deepEqual(preferred[0].choices,[]);
  const custom=buildGuidedDraft({title:"Mango",selectedTagIds:selected,groups:absent,questions:preferred,answers:{"confirmed-application":{mode:"other",text:"decorative wall panels"}}});
  assert.match(custom.description,/decorative wall panels/);
  assert.deepEqual(custom.tagIds,[]);
});

test("different confirmed material/use/appearance produces distinct natural copy; regeneration varies without duplicate material in name",()=>{
  const taxonomy=[...groups,{id:"texture",name:"Pattern",tags:[{id:"striped",name:"Striped"}]}];
  const first=descriptionVariant("Mango Marble",["marble","beige","polished","floor"],taxonomy,0,patch([199,174,146]));
  const second=descriptionVariant("Silver Mist",["marble","grey","wall"],taxonomy,0,patch(i=>i%2?[238,238,238]:[65,65,65]));
  const third=descriptionVariant("Morning Haze",["marble","grey","polished","striped"],taxonomy,0);
  assert.equal((first.match(/marble/gi)||[]).length,1);
  assert.match(first,/beige tones/);assert.match(first,/flooring/);
  assert.match(second,/gray tones/);assert.match(second,/wall cladding/);assert.match(second,/linear tonal patterns/i);
  assert.match(third,/striped pattern/);
  assert.notEqual(first,second);assert.notEqual(second,third);
  assert.equal(first,descriptionVariant("Mango Marble",["marble","beige","polished","floor"],taxonomy,0,patch([199,174,146])));
  const variants=Array.from({length:6},(_,i)=>descriptionVariant("Mango Marble",["marble","grey","polished"],taxonomy,i));
  assert.ok(new Set(variants).size>=4);
  for(const draft of variants) {
    assert.equal((draft.match(/Mango Marble/g)||[]).length,1);
    assert.equal((draft.match(/marble/gi)||[]).length,1);
    assert.match(draft,/gray tones/i);assert.match(draft,/polished finish/i);
  }
  const dark=descriptionVariant("Unknown slab",[],taxonomy,0,patch([12,12,12]));
  assert.doesNotMatch(dark,/black tones|uniform surface|light-and-dark|pattern|finish|origin|outdoor/i);
});
