import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../lib/catalogue/material-search.ts",import.meta.url),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace('"./web-photo-assist"',JSON.stringify(new URL("../lib/catalogue/web-photo-assist.ts",import.meta.url).href));
const {validateMaterialQuery,materialSearchUrl,parseMaterialSearch,requestMaterialSearch}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
test("only bounded stone names allowed; endpoint and search context fixed",()=>{
 assert.equal(validateMaterialQuery("  Mango   Marble "),"Mango Marble");
 assert.equal(validateMaterialQuery("मकराना Marble"),"मकराना Marble");
 for(const invalid of ["", "x@example.com","https://example.com","www.example.com",'stone" OR granite',"phone 12345 67890","!syntax", "a".repeat(121)])assert.equal(validateMaterialQuery(invalid),null);
 const url=materialSearchUrl("Mango Marble");
 assert.equal(url.origin,"https://en.wikipedia.org");assert.equal(url.pathname,"/w/api.php");assert.equal(url.searchParams.get("srsearch"),'"Mango Marble" stone');assert.equal(url.searchParams.get("srlimit"),"5");
});
test("untrusted results plain text, fixed source links, short excerpts and bounded deduplication",()=>{
 const first={ns:0,pageid:42,title:"<b>Marble</b>",snippet:'<span class="searchmatch">Marble</span> &amp; stone <script>hello</script> '+ "word ".repeat(80),url:"javascript:alert(1)"};
 const r=parseMaterialSearch({query:{search:[first,first,{...first,pageid:-1},{...first,pageid:55,ns:1},...Array.from({length:8},(_,i)=>({...first,pageid:i+100}))]}});
 assert.equal(r.results.length,5);assert.equal(r.results[0].href,"https://en.wikipedia.org/?curid=42");
 assert.equal(r.results[0].title,"Marble");assert.ok(!/[<>]/.test(r.results[0].snippet));assert.ok(r.results[0].snippet.split(" ").length<=23);
 assert.throws(()=>parseMaterialSearch({error:{code:"maxlag"}}));
});
test("fixed provider request, no images or keys, finite timeout, redirects disabled and oversize rejected",async()=>{
 let calls=0;
 const result=await requestMaterialSearch("Mango Marble",async(url,options)=>{calls++;assert.equal(url.origin,"https://en.wikipedia.org");assert.equal(options.cache,"no-store");assert.equal(options.redirect,"error");assert.ok(options.signal instanceof AbortSignal);assert.equal(options.body,undefined);assert.equal(options.headers.Accept,"application/json");return Response.json({query:{search:[]}})});
 assert.equal(calls,1);assert.deepEqual(result,{results:[]});
 await assert.rejects(requestMaterialSearch("Mango Marble",async()=>new Response("X".repeat(50*1024),{headers:{"content-type":"application/json"}})));
 await assert.rejects(requestMaterialSearch("Mango Marble",async()=>new Response("abc",{status:503})));
});
