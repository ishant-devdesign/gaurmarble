// Run against build configured with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321.
// Synthetic auth, object storage and RPC fixture; no production data or calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const dbOrigin='http://127.0.0.1:54321',origin='http://127.0.0.1:54322';
const uid='550e8400-e29b-41d4-a716-446655440000',id='550e8400-e29b-41d4-a716-446655440001',sid='550e8400-e29b-41d4-a716-446655440099';
const email='fixture@example.invalid',user={id:uid,aud:'authenticated',role:'authenticated',email,created_at:'2026-01-01T00:00:00Z',app_metadata:{},user_metadata:{}};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const token=`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:uid,email,session_id:sid,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})}.ZHVtbXk`;
const authSession={access_token:token,refresh_token:'dummy',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};
const cookie='sb-127-auth-token=base64-'+encode(authSession);
const raw=async req=>{const chunks=[];for await(const chunk of req)chunks.push(chunk);return Buffer.concat(chunks);};
test('actual gallery endpoints normalize bounded images, bind ownership, retry without duplicate objects, and confirm only committed updates',{timeout:120000},async()=>{
 let active=true,stale=false;const uploads=new Map(),writes=[];
 const fixture=createServer(async(req,res)=>{
  const url=new URL(req.url,dbOrigin);const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  if(url.pathname==='/auth/v1/user')return send(user);
  if(url.pathname==='/auth/v1/token'||url.pathname==='/auth/v1/verify')return send(authSession);
  if(url.pathname==="/rest/v1/admin_device_unlock")return send([]);
 if(url.pathname==='/rest/v1/rpc/gaur_record_admin_session'){const data=JSON.parse(await raw(req));return send(active&&data.p_session_id===sid&&data.p_user_id===uid);}
  if(url.pathname==='/rest/v1/catalogue_entries')return send(url.searchParams.get('id')===`eq.${id}`?[{id}]:[]);
  const prefix='/storage/v1/object/catalogue-images/';
  if(url.pathname.startsWith(prefix)&&req.method==='POST'){
   const path=url.pathname.slice(prefix.length),data=await raw(req);
   if(uploads.has(path))return send({statusCode:'409',message:'Asset Already Exists',error:'Duplicate'},409);
   uploads.set(path,data);return send({Key:`catalogue-images/${path}`});
  }
  if(url.pathname==='/storage/v1/object/list/catalogue-images'){
   const body=JSON.parse(await raw(req));return send([...uploads.keys()].filter(path=>path.startsWith(body.prefix+'/')).map(path=>({name:path.split('/').at(-1)})));
  }
  if(url.pathname==='/rest/v1/rpc/gaur_save_catalogue_gallery'){
   const data=JSON.parse(await raw(req)); writes.push(data); return send(!stale&&data.p_entry_id===id&&data.p_session_id===sid&&data.p_user_id===uid);
  }
  return send({error:'Unexpected fixture path',path:url.pathname},404);
 });
 fixture.listen(54321,'127.0.0.1');await once(fixture,'listening');
 const app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','54322'],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:dbOrigin,NEXT_PUBLIC_SUPABASE_ANON_KEY:'test-only',SUPABASE_SERVICE_ROLE_KEY:'test-only',NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']});
 let logs='';app.stdout.on('data',x=>logs+=x);app.stderr.on('data',x=>logs+=x);
 const req=async(path,body,headers={})=>{const res=await fetch(origin+path,{method:'POST',headers:{cookie,origin,'Content-Type':'application/json',...headers},body});return [res.status,await res.json()];};
 const upload='/api/admin/catalogue/gallery/upload?entryId='+id,commit='/api/admin/catalogue/gallery';
 try{
  for(let i=0;i<100;i++){try{if((await fetch(origin+'/favicon.ico')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const jpeg=await sharp({create:{width:1200,height:800,channels:3,background:'#787665'}}).jpeg().withMetadata({orientation:6}).toBuffer();
  assert.equal((await req(upload,jpeg,{'Content-Type':'image/jpeg',origin:'https://attacker.invalid'}))[0],403);
  assert.equal((await req(upload,jpeg,{'Content-Type':'image/jpeg',cookie:''}))[0],401);
  assert.equal((await req(upload,Buffer.alloc(1024*1024+1),{'Content-Type':'image/jpeg'}))[0],413);
  assert.equal((await req(upload,Buffer.from('fake photo'),{'Content-Type':'image/jpeg'}))[0],422);
  assert.equal((await req(upload,jpeg,{'Content-Type':'image/svg+xml'}))[0],415);
  assert.equal(uploads.size,0);assert.equal(writes.length,0);
  const [status,result]=await req(upload,jpeg,{'Content-Type':'image/jpeg'});assert.equal(status,201,JSON.stringify(result));assert.equal(uploads.size,1);
  const [path,bytes]=[...uploads.entries()][0];const meta=await sharp(bytes).metadata();assert.equal(meta.format,'jpeg');assert.equal(meta.exif,undefined);assert.ok(meta.width<=1024&&meta.height<=1024);assert.match(path,new RegExp('^catalogue/'+id+'/gallery/[0-9a-f]{64}\\.jpg$'));assert.ok(path.endsWith(createHash('sha256').update(bytes).digest('hex')+'.jpg'));
  assert.equal(result.imageUrl,dbOrigin+'/storage/v1/object/public/catalogue-images/'+path);
  const [retry,retryValue]=await req(upload,jpeg,{'Content-Type':'image/jpeg'});assert.equal(retry,201);assert.equal(retryValue.imageUrl,result.imageUrl);assert.equal(uploads.size,1);
  const body={entryId:id,expectedCover:null,expectedUrls:[],photoUrls:[result.imageUrl]};
  assert.equal((await req(commit,JSON.stringify({...body,photoUrls:[result.imageUrl.replace(id,uid)]})))[0],400);
  assert.equal((await req(commit,JSON.stringify({...body,photoUrls:[result.imageUrl,result.imageUrl]})))[0],400);
  assert.equal(writes.length,0,'upload and bad commit never change catalogue records');
  assert.equal((await req(commit,JSON.stringify(body)))[0],200);assert.equal(writes.length,1);assert.deepEqual(writes[0].p_photo_urls,[result.imageUrl]);
  stale=true;assert.equal((await req(commit,JSON.stringify(body)))[0],409);
  active=false;assert.equal((await req(upload,jpeg,{'Content-Type':'image/jpeg'}))[0],403);assert.equal((await req(commit,JSON.stringify(body)))[0],403);assert.equal(writes.length,2);
 }catch(error){throw new Error(error.message+'\n'+logs);}finally{app.kill('SIGTERM');fixture.closeAllConnections();await new Promise(resolve=>fixture.close(resolve));}
});
