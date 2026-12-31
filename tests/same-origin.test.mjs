import test from 'node:test';
import assert from 'node:assert/strict';
import {isSameOriginMutation} from '../lib/security/same-origin.ts';
const req=(origin,host,site,url='http://localhost:3000/api/admin/guides')=>new Request(url,{method:'POST',headers:{...(origin?{origin}:{}),...(host?{host}:{}),...(site?{'sec-fetch-site':site}:{})}});
test('same-origin mutation accepts actual proxy target and rejects unrelated origins',()=>{
 assert.equal(isSameOriginMutation(req('http://localhost:3000')),true);
 assert.equal(isSameOriginMutation(req('http://127.0.0.1:54322','127.0.0.1:54322','same-origin')),true);
 assert.equal(isSameOriginMutation(req('https://gaurmarble.com','gaurmarble.com','same-origin')),true);
 assert.equal(isSameOriginMutation(req('https://gaurmarble.com','gaurmarble.com','cross-site')),false);
 assert.equal(isSameOriginMutation(req('https://evil.invalid','gaurmarble.com','same-origin')),false);
 assert.equal(isSameOriginMutation(req('http://gaurmarble.com','gaurmarble.com','same-site')),false);
 assert.equal(isSameOriginMutation(req(null,'gaurmarble.com','same-origin')),false);
 assert.equal(isSameOriginMutation(req('null','gaurmarble.com','same-origin')),false);
});
