import test from "node:test";
import assert from "node:assert/strict";
import { validateGuideDocument, GuideValidationError, guideMediaUrls, guideVideoUrls, suggestedGuideSlug, GUIDE_BLOCK_TYPES, isGuideImageUrl, isGuideUploadUrl, isGuideVideoUrl } from "../lib/admin/guide-validation.ts";

const origin = "https://project.supabase.co";
const url = origin + "/storage/v1/object/public/catalogue-images/catalogue/entry/photo.webp";
const video = origin + "/storage/v1/object/public/catalogue-images/catalogue/entry/demo.mp4";
const base = { title: " Marble Guide ", slug: "marble-guide", category: "Selection", excerpt: "A short guide", status: "published", cover: null, sources: [], relatedSlugs: [], blocks: [{type:"paragraph", text:"A useful paragraph."}] };
test("all seventeen non-code block shapes validate and normalize to plain data", () => {
  const blocks = [
    {type:"heading",text:"Heading",level:2}, {type:"paragraph",text:"<img src=x onerror=evil> (plain text)",html:"ignored"},
    {type:"list",items:["One"],ordered:true},{type:"checklist",items:["Check"]},{type:"callout",title:"Tip",text:"Useful"},
    {type:"quote",text:"Value",attribution:"Supplier"},{type:"divider"},{type:"table",headers:["A","B"],rows:[["x","y"]]},
    {type:"accordion",items:[{title:"Question",text:"Answer"}]},{type:"two-columns",left:"Left",right:"Right"},
    {type:"image",src:url,alt:"Marble",width:100,height:200,caption:"Stone"},
    {type:"gallery",images:[{src:url,alt:"Detail"},{src:"/guides/stone-care.webp",alt:"Care"}]},
    {type:"link",label:"Catalogue",href:"/catalogue"},{type:"metric",value:"12 ft",label:"Length",detail:"Example"},
    {type:"timeline",items:[{title:"Day one",text:"Prepare"}]},
    {type:"stepper",items:[{title:"Step one",text:"Measure"}]},
    {type:"video",src:video,title:"Process demonstration",caption:"Measurement procedure."}
  ];
  const result = validateGuideDocument({...base,blocks,cover:{src:"/guides/stone-care.webp",alt:"Care"},sources:[{label:"Source",href:"https://example.org/source"}],relatedSlugs:["other-guide","other-guide"]},origin);
  assert.equal(result.title, "Marble Guide");
  assert.equal(result.blocks.length, GUIDE_BLOCK_TYPES.length);
  assert.deepEqual([...new Set(result.blocks.map(b=>b.type))].sort(), [...GUIDE_BLOCK_TYPES].sort());
  assert.equal(result.blocks[1].text,blocks[1].text);
  assert.equal("html" in result.blocks[1],false);
  assert.equal(result.cover.src,"/guides/stone-care.webp");
  assert.deepEqual(result.relatedSlugs,["other-guide"]);
  assert.deepEqual(guideMediaUrls(result),[url]);
  assert.deepEqual(guideVideoUrls(result),[video]);
});
test("draft may be incomplete but cannot contain unsafe media or URLs", () => {
  const draft = { ...base, status:"draft", excerpt:"", category:"", blocks:[{type:"paragraph",text:""},{type:"image",src:"",alt:""},{type:"video",src:"",title:"",caption:""}] };
  assert.equal(validateGuideDocument(draft,origin).status,"draft");
  assert.throws(() => validateGuideDocument({...draft,status:"published"},origin),GuideValidationError);
  assert.throws(() => validateGuideDocument({...draft,blocks:[{type:"video",src:"https://example.org/evil.mp4",title:"",caption:""}]},origin),GuideValidationError);
  assert.throws(() => validateGuideDocument({...draft,blocks:[{type:"link",label:"",href:"javascript:alert(1)"}]},origin),GuideValidationError);
});
test("publish rejects empty/inconsistent, oversized, arbitrary HTML blocks and unsafe links", () => {
  for (const override of [
    {title:" "},{slug:"BAD slug"},{slug:"../"},{slug:"bad--slug"},{excerpt:""},{category:""},{blocks:[]},
    {blocks:[{type:"heading",text:"Heading"},{type:"divider"}]},
    {blocks:[{type:"code",code:"<script>evil</script>"}]},
    {blocks:[{type:"html",html:"<script>evil</script>"}]},
    {blocks:[{type:"table",headers:["A","B"],rows:[["x"]]}]},
    {blocks:[{type:"table",headers:["A"],rows:[]}]},
    {blocks:[{type:"paragraph",text:"x".repeat(6001)}]},
    {blocks:Array(101).fill({type:"divider"})},
    {blocks:[{type:"image",src:"https://example.org/leak.png",alt:"bad"}]},
    {blocks:[{type:"image",src:url,alt:"",width:100,height:0}]},
    {blocks:[{type:"video",src:video,title:"",caption:""}]},
    {blocks:[{type:"video",src:video,title:"Title",caption:""}]},
    {blocks:[{type:"link",label:"Bad",href:"//evil.example"}]},
    {sources:[{label:"Bad",href:"https://user:secret@evil.example"}]},
    {sources:[{label:"Bad",href:"data:text/html,xx"}]},
    {sources:[{label:"Bad",href:"/\\evil.example"}]},
    {relatedSlugs:["marble-guide"]},
    {relatedSlugs:["BAD"]}
  ]) assert.throws(()=>validateGuideDocument({...base,...override},origin),GuideValidationError,JSON.stringify(override));
});
test("approved media URLs stay on the exact own HTTPS origin and bucket; no encoded paths or credentials", () => {
  assert.equal(isGuideImageUrl(url,origin),true);
  assert.equal(isGuideImageUrl("/guides/buying-natural-stone.webp",origin),true);
  assert.equal(isGuideVideoUrl(video,origin),true);
  for(const candidate of [
    url+"?token=x",url+"#foo",url.replace("project.supabase.co","project.supabase.co.evil.example"),
    url.replace("https://","https://user@"),url.replace("/entry/","/../"),url.replace("/entry/","/%2e%2e/"),
    url.replace("photo.webp","file.svg"),"/private.jpeg","data:image/png;evil"
  ]) assert.equal(isGuideImageUrl(candidate,origin),false,candidate);
  for(const candidate of [video.replace(".mp4",".html"),video.replace("catalogue-images","other"),"https://video.example/a.webm",video+"?signature=secret"]) {
    assert.equal(isGuideVideoUrl(candidate,origin),false,candidate);
  }
  assert.equal(suggestedGuideSlug("  Marble & Gránite — Care! "),"marble-granite-care");
});

test("only server-normalized UUID WebP guide uploads are accepted on the existing Supabase origin", () => {
  const uploaded=origin+"/storage/v1/object/public/guide-images/guides/550e8400-e29b-41d4-a716-446655440000.webp";
  assert.equal(isGuideUploadUrl(uploaded,origin),true);
  assert.equal(isGuideImageUrl(uploaded,origin),true);
  for(const bad of [uploaded.replace(".webp",".jpg"),uploaded.replace("guide-images","other"),uploaded.replace("guides/","guides/../guides/"),uploaded+"?x",uploaded.replace("project.supabase.co","evil.example"),uploaded.replace("550e8400","notsafe")]) assert.equal(isGuideUploadUrl(bad,origin),false,bad);
  const result=validateGuideDocument({...base,cover:{src:uploaded,alt:"Stone"},blocks:[{type:"image",src:uploaded,alt:"Stone sample"}]},origin);
  assert.deepEqual(guideMediaUrls(result),[uploaded]);
});

test("all five shipped guide documents remain editable through the validator", async () => {
  const {seedGuides}=await import("../lib/guides/seed.ts");
  assert.equal(seedGuides.length,5);
  for(const guide of seedGuides) {
    const result=validateGuideDocument({...guide,status:"published",cover:guide.cover??null,sources:guide.sources??[],relatedSlugs:guide.relatedSlugs??[]},origin);
    assert.equal(result.slug,guide.slug);
    assert.ok(result.blocks.length>0);
  }
});
