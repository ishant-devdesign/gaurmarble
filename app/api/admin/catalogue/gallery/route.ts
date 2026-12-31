import { NextResponse } from "next/server";
import { getVerifiedAdminContext,AdminAuthError } from "@/lib/supabase/auth";
import { isSameOriginMutation } from "@/lib/security/same-origin";
import { uuidPattern } from "@/lib/admin/inventory";
import { MAX_STONE_PHOTOS,ownedGalleryUrl } from "@/lib/catalogue/gallery";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
const urlList=(value:unknown,max=MAX_STONE_PHOTOS):value is string[]=>Array.isArray(value)&&value.length<=max&&value.every(url=>typeof url==='string'&&url.length>0&&url.length<=2048)&&new Set(value).size===value.length;
export async function POST(request:Request){
 try{
  if(!isSameOriginMutation(request))return reply({error:"Untrusted request"},403);
  const {user,service,sessionId}=await getVerifiedAdminContext();
  // Max 6 URLs twice, with generous overhead; bound even chunked bodies.
  if(!request.body)return reply({error:"Missing gallery"},400);
  const reader=request.body.getReader(),parts:Uint8Array[]=[];let n=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>32_768){void reader.cancel().catch(()=>{});return reply({error:"Gallery request too large"},413);}parts.push(value);}}finally{reader.releaseLock();}
  let body;try{body=JSON.parse(Buffer.concat(parts,n).toString('utf8'));}catch{return reply({error:"Invalid gallery"},400);}
  const {entryId,expectedCover,expectedUrls,photoUrls}=body??{};
  if(typeof entryId!=='string'||!uuidPattern.test(entryId)||(expectedCover!==null&&(typeof expectedCover!=='string'||expectedCover.length>2048))||!urlList(expectedUrls)||!urlList(photoUrls)||photoUrls.length===0)return reply({error:"Choose up to six distinct photos"},400);
  const old=new Set([expectedCover,...expectedUrls]);
  if(photoUrls.some(url=>!old.has(url)&&!ownedGalleryUrl(url,entryId,process.env.NEXT_PUBLIC_SUPABASE_URL??'')))return reply({error:"Photo does not belong to this stone"},400);
  const {data,error}=await service.rpc('gaur_save_catalogue_gallery',{p_session_id:sessionId,p_user_id:user.id,p_email:user.email,p_entry_id:entryId,p_expected_cover:expectedCover,p_expected_urls:expectedUrls,p_photo_urls:photoUrls});
  if(error){if(error.code==='42501')return reply({error:"Admin session ended"},403);if(error.code==='P0002')return reply({error:"Entry not found"},404);if(error.code==='22023')return reply({error:"Invalid or missing photo"},400);return reply({error:"Could not save gallery"},503);}
  if(data!==true)return reply({error:"This stone's gallery changed elsewhere. Reload the editor before saving."},409);
  return reply({success:true,photoUrls,imageUrl:photoUrls[0]});
 }catch(error){if(error instanceof AdminAuthError)return reply({error:error.message},error.status);return reply({error:"Could not save gallery"},503);}
}
