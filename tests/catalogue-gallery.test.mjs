import test from 'node:test';
import assert from 'node:assert/strict';
import {galleryBase,galleryUrls,storedGalleryPhotos,chooseCover,moveGalleryPhoto,ownedGalleryUrl,galleryPhotoPath,savePhotoGallery} from '../lib/catalogue/gallery.ts';
const id='550e8400-e29b-41d4-a716-446655440001',host='https://fixture.supabase.co';
const url=(entry=id,hash='a'.repeat(64))=>host+'/storage/v1/object/public/catalogue-images/'+galleryPhotoPath(entry,hash);
test('legacy cover preserved, gallery order deduplicated, starred photo first and extra controls',()=>{
 const old='https://legacy.invalid/photo.jpg',a=url(),b=url(id,'b'.repeat(64));
 assert.deepEqual(galleryBase({image_url:old}),{cover:old,urls:[]});
 assert.deepEqual(galleryUrls(old,[a,old,b,a]),[old,a,b]);
 const photos=storedGalleryPhotos({cover:old,urls:[a,b]});
 assert.deepEqual(chooseCover(photos,b).map(p=>p.url),[b,old,a]);
 assert.deepEqual(moveGalleryPhoto(photos,b,-1).map(p=>p.url),[old,b,a]);
 assert.deepEqual(moveGalleryPhoto(photos,a,-1),photos);
 assert.deepEqual(photos.map(p=>p.url),[old,a,b]);
});
test('new photo paths are same-origin and per-entry, with exact hash and no traversal/queries',()=>{
 assert.ok(ownedGalleryUrl(url(),id,host));
 for(const value of [url(id+'x'),url().replace(host,'https://evil.invalid'),url()+'?x=1',url()+'#x',url().replace('/gallery/','/gallery/../gallery/'),url().replace('/gallery/','/gallery/%2e%2e/gallery/'),url().replace('.jpg','.svg'),'blob:something']){
   // new URL normalizes dot segments, so raw values must be rejected rather than trusted.
   assert.equal(ownedGalleryUrl(value,id,host),false,value);
 }
});
test('atomic client gallery save checkpoints uploads, never commits partial data, and retries safely',async()=>{
 const previous='https://legacy.invalid/photo.jpg',base={cover:previous,urls:[]};
 const file1=new File(['abc'],'one.jpg',{type:'image/jpeg'}),file2=new File(['def'],'two.jpg',{type:'image/jpeg'});
 const photos=[{key:'two',url:'blob:two',file:file2},{key:'old',url:previous},{key:'one',url:'blob:one',file:file1}];
 const checkpoint={base,uploaded:new Map()},calls=[];let failUpload=true,failCommit=true;
 const ops={upload:async(id,file)=>{calls.push(file.name);if(file===file1&&failUpload)throw Error('upload failed');return file===file1?url():url(id,'b'.repeat(64));},commit:async(id,expected,urls)=>{calls.push(['commit',expected,urls]);if(failCommit)throw Error('commit failed');}};
 await assert.rejects(savePhotoGallery(id,photos,checkpoint,ops),/upload failed/);assert.deepEqual(calls,['two.jpg','one.jpg']);assert.equal(checkpoint.base,base);
 failUpload=false;await assert.rejects(savePhotoGallery(id,photos,checkpoint,ops),/commit failed/);assert.equal(calls.filter(x=>x==='two.jpg').length,1);assert.equal(checkpoint.base,base);
 failCommit=false;const saved=await savePhotoGallery(id,photos,checkpoint,ops);assert.deepEqual(saved,[url(id,'b'.repeat(64)),previous,url()]);assert.deepEqual(checkpoint.base,{cover:saved[0],urls:saved});assert.equal(calls.filter(x=>x==='one.jpg').length,2);
 const count=calls.length;await savePhotoGallery(id,photos,checkpoint,ops);assert.equal(calls.length,count,'same successful gallery does not upload or commit again');
 await assert.rejects(savePhotoGallery(id,[photos[0],photos[0]],checkpoint,ops),/Duplicate/);
 await assert.rejects(savePhotoGallery(id,[],checkpoint,ops),/Choose/);
});
