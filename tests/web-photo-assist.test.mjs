import test from "node:test";
import assert from "node:assert/strict";
import {validateWebJpeg,stripCanvasJpegMetadata,parseWebReferences,readBounded,WEB_PHOTO_BYTES} from "../lib/catalogue/web-photo-assist.ts";
import {readFile} from "node:fs/promises";
import ts from "typescript";
const providerSource=await readFile(new URL("../lib/catalogue/web-photo-provider.ts",import.meta.url),"utf8");
const providerJs=ts.transpileModule(providerSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace('"./web-photo-assist"',JSON.stringify(new URL("../lib/catalogue/web-photo-assist.ts",import.meta.url).href));
const {requestWebPhotoReferences}=await import("data:text/javascript;base64,"+Buffer.from(providerJs).toString("base64"));
// Synthetic 32x16 Chromium canvas JPEG (no photo or metadata).
const jpeg=Buffer.from("/9j/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRWIEBcWHh8eARaZSkZJcGJZJST/2Q==","base64");
// Exact encoder fixture without APP segments.
const fixture=Buffer.from("/9j/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCAAQACADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJUAAAB//9k=","base64");
const exif=Buffer.from([255,225,0,8,69,120,105,102,0,0]);
test("strict JPEG bounds, metadata removal, rejection of trailing bytes and malformed image",()=>{
 assert.equal(validateWebJpeg(fixture),true);
 const withExif=Buffer.concat([fixture.subarray(0,2),exif,fixture.subarray(2)]);
 assert.equal(validateWebJpeg(withExif),false);assert.deepEqual(Buffer.from(stripCanvasJpegMetadata(withExif)),fixture);
 assert.equal(validateWebJpeg(Buffer.concat([fixture,Buffer.from("private")])),false);
 assert.equal(validateWebJpeg(new Uint8Array(WEB_PHOTO_BYTES+1)),false);assert.equal(validateWebJpeg(jpeg),false);
 const missingEnd=fixture.subarray(0,fixture.length-2);assert.equal(validateWebJpeg(missingEnd),false);
});
test("untrusted references capped, deduplicated and only safe HTTPS links",()=>{
 const r=parseWebReferences({responses:[{webDetection:{bestGuessLabels:[{label:"Candidate"}],webEntities:[{description:"Candidate"},{description:"Different"}],pagesWithMatchingImages:[{url:"https://example.com/page",pageTitle:"Reference"},{url:"javascript:alert(1)"},{url:"https://127.0.0.1/a"},{url:"https://user:pass@example.com/"},{url:"https://example.com/page"}],visuallySimilarImages:[{url:"http://example.com/a"},{url:"https://example.org/stone.jpg"}]}}]});
 assert.deepEqual(r,{entities:["Candidate","Different"],pages:[{url:"https://example.com/page",title:"Reference"}],similar:["https://example.org/stone.jpg"]});
 assert.throws(()=>parseWebReferences({responses:[{error:{message:"secret provider error"}}]}));
});
test("stream bounds and mock provider request sends exactly one metadata-free image, no arbitrary URL",async()=>{
 await assert.rejects(readBounded(new Response("abcdef").body,4));
 let calls=0;const result=await requestWebPhotoReferences(fixture,"fake-key",async(url,init)=>{calls++;assert.equal(url,"https://vision.googleapis.com/v1/images:annotate");assert.equal(init.method,"POST");assert.equal(init.headers["x-goog-api-key"],"fake-key");assert.equal(init.redirect,"error");const body=JSON.parse(init.body);assert.deepEqual(body,{requests:[{image:{content:fixture.toString("base64")},features:[{type:"WEB_DETECTION",maxResults:8}]}]});return Response.json({responses:[{webDetection:{webEntities:[{description:"Reference term"}]}}]})});
 assert.equal(calls,1);assert.deepEqual(result.entities,["Reference term"]);
 await assert.rejects(requestWebPhotoReferences(Buffer.from("invalid"),"fake-key",()=>{throw Error("Must not call")}));
});
