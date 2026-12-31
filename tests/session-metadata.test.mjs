import test from "node:test";
import assert from "node:assert/strict";
import {describeAgent,sessionMetadata} from "../lib/admin/session-metadata.ts";
const headers=new Headers({"user-agent":"Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36 Edg/130","x-vercel-forwarded-for":"203.0.113.4","x-vercel-ip-city":"New%20Delhi","x-vercel-ip-country-region":"DL","x-vercel-ip-country":"IN","x-forwarded-for":"1.2.3.4","x-vercel-ip-latitude":"28.6"});
test("coarse device/browser and verified Vercel-only location headers",()=>{
 assert.deepEqual(sessionMetadata(headers,true),{device:"Computer",browser:"Edge",os:"Windows",ip:"203.0.113.4",city:"New Delhi",region:"DL",country:"IN"});
 assert.deepEqual(sessionMetadata(headers,false),{device:"Computer",browser:"Edge",os:"Windows",ip:null,city:null,region:null,country:null});
 assert.equal(describeAgent("iPhone CriOS/12 Safari/1").device,"Phone");
 assert.equal(describeAgent("iPad Safari/1").os,"iOS/iPadOS");
 const malformed=new Headers({"x-vercel-forwarded-for":"203.0.113.4,1.2.3.4","x-vercel-ip-city":"%zz","x-vercel-ip-country":"<>"});
 assert.equal(sessionMetadata(malformed,true).ip,null);assert.equal(sessionMetadata(malformed,true).city,null);assert.equal(sessionMetadata(malformed,true).country,null);
});
