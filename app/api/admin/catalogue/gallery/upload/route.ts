import { createHash } from "node:crypto";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { getVerifiedAdminContext,AdminAuthError } from "@/lib/supabase/auth";
import { isSameOriginMutation } from "@/lib/security/same-origin";
import { uuidPattern } from "@/lib/admin/inventory";
import { galleryPhotoPath,STONE_IMAGE_LIMIT } from "@/lib/catalogue/gallery";
export const runtime="nodejs";
const respond=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request){
 try{
  if(!isSameOriginMutation(request))return respond({error:"Untrusted request"},403);
  const entryId=new URL(request.url).searchParams.get('entryId');
  if(!entryId||!uuidPattern.test(entryId))return respond({error:"Invalid entry"},400);
  const mime=request.headers.get('content-type');
  if(mime!=='image/jpeg'&&mime!=='image/png')return respond({error:"Choose a JPEG or PNG photo"},415);
  const length=request.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>STONE_IMAGE_LIMIT))return respond({error:"Photo must be 1 MB or smaller"},413);
  const {supabase}=await getVerifiedAdminContext();
  const entry=await supabase.from('catalogue_entries').select('id').eq('id',entryId).maybeSingle();
  if(entry.error)return respond({error:"Could not verify entry"},503);
  if(!entry.data)return respond({error:"Entry not found"},404);
  if(!request.body)return respond({error:"No photo received"},400);
  const reader=request.body.getReader(),chunks:Uint8Array[]=[];let bytes=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>STONE_IMAGE_LIMIT){void reader.cancel().catch(()=>{});return respond({error:"Photo must be 1 MB or smaller"},413);}chunks.push(value);}}finally{reader.releaseLock();}
  if(!bytes)return respond({error:"No photo received"},400);
  let data:Buffer;
  try{
   const image=sharp(Buffer.concat(chunks,bytes),{failOn:'warning',limitInputPixels:16_000_000});
   const metadata=await image.metadata();
   if(metadata.format!==(mime==='image/png'?'png':'jpeg')||!metadata.width||!metadata.height||(metadata.pages??1)!==1)return respond({error:"Choose a valid still photo"},415);
   data=await image.autoOrient().resize(1024,1024,{fit:'inside',withoutEnlargement:true}).jpeg({quality:82}).timeout({seconds:10}).toBuffer();
   if(data.length>STONE_IMAGE_LIMIT)return respond({error:"Processed photo exceeds 1 MB"},413);
  }catch{return respond({error:"Could not read photo"},422);}
  const {supabase:active}=await getVerifiedAdminContext();
  const path=galleryPhotoPath(entryId,createHash('sha256').update(data).digest('hex'));
  const bucket=active.storage.from('catalogue-images');
  const upload=await bucket.upload(path,data,{contentType:'image/jpeg',upsert:false,cacheControl:'31536000'});
  if(upload.error){
    // A deterministic content path lets a lost response be retried without
    // creating another object. Only treat verified existence as success.
    const {data:existing,error}=await bucket.list(path.slice(0,path.lastIndexOf('/')),{search:path.split('/').at(-1),limit:10});
    if(error||!existing?.some(item=>item.name===path.split('/').at(-1)))return respond({error:"Could not store photo"},503);
  }
  return respond({imageUrl:bucket.getPublicUrl(path).data.publicUrl},201);
 }catch(error){if(error instanceof AdminAuthError)return respond({error:error.message},error.status);return respond({error:"Photo upload failed"},503);}
}
