import test from "node:test";import assert from "node:assert/strict";
import {PageCache} from "../lib/admin/page-cache.ts";
test("prefetched page reuses in-flight request and renders cached result without another network call",async()=>{
 let calls=0;const cache=new PageCache(2,1000);let release;
 const loader=()=>{calls++;return new Promise(resolve=>release=resolve);};
 const prefetch=cache.get("query:2",loader);
 const navigation=cache.get("query:2",loader);assert.equal(prefetch,navigation);
 await Promise.resolve();release({entries:["page2"],totalCount:25});
 assert.deepEqual(await navigation,{entries:["page2"],totalCount:25});
 assert.deepEqual(await cache.get("query:2",loader),{entries:["page2"],totalCount:25});assert.equal(calls,1);
});
test("stale query cancellation, bounded cache and TTL",async()=>{
 let time=0;const cache=new PageCache(2,100,()=>time);
 let aborted=false;const stale=cache.get("old:1",signal=>new Promise((resolve,reject)=>{signal.addEventListener("abort",()=>{aborted=true;reject(new DOMException("aborted","AbortError"));});}));
 await Promise.resolve();cache.invalidate();await assert.rejects(stale,/aborted/);assert.ok(aborted);
 await cache.get("new:1",async()=>1);await cache.get("new:2",async()=>2);await cache.get("new:3",async()=>3);
 assert.equal(cache.peek("new:1"),undefined);assert.equal(cache.peek("new:2"),2);time=101;assert.equal(cache.peek("new:3"),undefined);
 cache.invalidate();assert.equal(cache.peek("new:2"),undefined);
});
