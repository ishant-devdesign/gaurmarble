import test from 'node:test';import assert from 'node:assert/strict';
import {gmailThreadUrl,verifiedThreadId} from '../lib/email/gmail-thread.ts';
test('direct Gmail link uses decimal X-GM-THRID converted losslessly and account selected',()=>{
 const url=new URL(gmailThreadUrl('18446744073709551615','marblegaur@gmail.com'));assert.equal(url.origin,'https://mail.google.com');assert.equal(url.searchParams.get('authuser'),'marblegaur@gmail.com');assert.equal(url.hash,'#all/ffffffffffffffff');
 for(const id of ['0','18446744073709551616','22x','1/2','-1'])assert.equal(gmailThreadUrl(id,'marblegaur@gmail.com'),null);
 assert.equal(gmailThreadUrl('123','other.invalid'),null);
});
test('only the exact expected Message-ID header authorizes a thread link; ambiguous candidates fail closed',()=>{
 const row=(id,threadId)=>({headers:Buffer.from(`Message-ID: ${id}\r\n\r\n`),threadId});
 const expected='<expected@fixture.invalid>';
 assert.equal(verifiedThreadId([row('<different@fixture.invalid>','12'),row(expected,'42')],expected),'42');
 assert.equal(verifiedThreadId([row(expected,'42'),row(expected,'43')],expected),null);
 assert.equal(verifiedThreadId([row('<expected@fixture.invalid.other>','44')],expected),null);
 assert.equal(verifiedThreadId([row(expected,'not-a-number')],expected),null);
});
