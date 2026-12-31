import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { assertGuideMediaRequest, readGuideMediaBody, normalizeGuideImage, GUIDE_MEDIA_INPUT_LIMIT, GUIDE_MEDIA_OUTPUT_LIMIT } from "../lib/guides/media.ts";
const origin="https://gaurmarble.com";
function req(data,headers={},url=origin+"/api/admin/guides/media/upload") {
  return new Request(url, { method:"POST",body:data,headers:{origin,"content-type":"image/png","x-gaur-media-consent":"public-image",...headers},...(data instanceof ReadableStream?{duplex:"half"}:{}) });
}
const status = n => error => error.status===n;

test("same-origin, explicit public consent, supported MIME and stated-size guard", () => {
  assert.equal(assertGuideMediaRequest(req(Buffer.from("x"))),"image/png");
  for (const headers of [{origin:"https://other.invalid"},{"sec-fetch-site":"cross-site"},{"x-gaur-media-consent":""}]) assert.throws(()=>assertGuideMediaRequest(req(Buffer.from("x"),headers)),status(403));
  assert.throws(()=>assertGuideMediaRequest(req(Buffer.from("x"),{"content-type":"image/svg+xml"})),status(415));
  assert.throws(()=>assertGuideMediaRequest(req(Buffer.from("x"),{"content-length":String(GUIDE_MEDIA_INPUT_LIMIT+1)})),status(413));
  const noOrigin = new Request(origin+"/api/admin/guides/media/upload",{method:"POST",body:"x",headers:{"content-type":"image/png","x-gaur-media-consent":"public-image"}});
  assert.throws(()=>assertGuideMediaRequest(noOrigin),status(403));
});

test("bounded stream rejects oversized chunked or mislabeled body and empty input",async()=>{
  const chunked=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(GUIDE_MEDIA_INPUT_LIMIT));controller.enqueue(new Uint8Array(1));controller.close();}});
  await assert.rejects(readGuideMediaBody(req(chunked,{"content-length":"1"})),status(413));
  await assert.rejects(readGuideMediaBody(req(Buffer.alloc(0))),status(400));
  assert.deepEqual(await readGuideMediaBody(req(Buffer.from("abc"))),Buffer.from("abc"));
});

test("normalization preserves orientation, bounds pixels and strips EXIF/ICC metadata",async()=>{
  const jpeg=await sharp({create:{width:800,height:2400,channels:3,background:"#123456"}}).jpeg().withMetadata({orientation:6}).toBuffer();
  const output=await normalizeGuideImage(jpeg,"image/jpeg");
  const meta=await sharp(output).metadata();
  assert.equal(meta.format,"webp");
  assert.equal(meta.width,1600); assert.equal(meta.height,533);
  assert.equal(meta.exif,undefined); assert.equal(meta.icc,undefined);
  assert.ok(output.length<=GUIDE_MEDIA_OUTPUT_LIMIT);
  const png=await sharp({create:{width:500,height:300,channels:4,background:"#12345680"}}).png().toBuffer();
  const pngMeta=await sharp(await normalizeGuideImage(png,"image/png")).metadata();
  assert.equal(pngMeta.width,500); assert.equal(pngMeta.height,300); assert.ok(pngMeta.hasAlpha);
  await assert.rejects(normalizeGuideImage(png,"image/jpeg"),status(415));
  await assert.rejects(normalizeGuideImage(Buffer.from("<svg onload=alert(1)>"),"image/webp"),status(422));
  const huge=await sharp({create:{width:5000,height:5000,channels:3,background:"#aaa"}}).png().toBuffer();
  await assert.rejects(normalizeGuideImage(huge,"image/png"),status(422));
});

test("storage RLS guards guide bucket even against broad legacy grants; unaffected catalogue & service role", {skip:!process.env.GAUR_PGLITE_MODULE}, async()=>{
  const {PGlite}=await import(process.env.GAUR_PGLITE_MODULE);
  const db=new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema storage; grant usage on schema storage to anon,authenticated,service_role;
      create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant all on storage.objects to anon,authenticated,service_role;
      create policy fixture_permissive on storage.objects for all to anon,authenticated using(true) with check(true);
      insert into storage.buckets values ('catalogue-images','catalogue-images',true,null,null);
      insert into storage.objects values ('catalogue-images','catalogue/demo.webp');
    `);
    const sql=await readFile(new URL("../supabase/migrations-review/12_guide_media.sql",import.meta.url),"utf8");
    await db.exec(sql); await db.exec(sql);
    const row=(await db.query("select public,file_size_limit,allowed_mime_types from storage.buckets where id='guide-images'")).rows[0];
    assert.equal(row.public,true); assert.equal(Number(row.file_size_limit),2097152); assert.deepEqual(row.allowed_mime_types,["image/webp"]);
    await db.exec("set role service_role; insert into storage.objects values ('guide-images','guides/demo.webp');");
    for(const role of ["anon","authenticated"]){
      await db.exec("reset role; set role "+role);
      assert.deepEqual((await db.query("select bucket_id from storage.objects")).rows,[{bucket_id:"catalogue-images"}]);
      await assert.rejects(db.query("insert into storage.objects values('guide-images','guides/forbidden.webp')"),/row-level security/i);
      await assert.rejects(db.query("update storage.objects set bucket_id='guide-images' where bucket_id='catalogue-images'"),/row-level security/i);
      await db.exec("delete from storage.objects where bucket_id='guide-images'");
    }
    await db.exec("reset role; set role service_role;");
    assert.equal((await db.query("select * from storage.objects where bucket_id='guide-images'")).rows.length,1);
  } finally {await db.close();}
});
