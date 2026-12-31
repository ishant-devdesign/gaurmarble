import { isSameOriginMutation } from "@/lib/security/same-origin";
import { NextResponse } from "next/server";
import { AdminAuthError,getVerifiedAdminContext } from "@/lib/supabase/auth";
import { WEB_PHOTO_BYTES,readBounded,validateWebJpeg } from "@/lib/catalogue/web-photo-assist";
import {requestWebPhotoReferences} from "@/lib/catalogue/web-photo-provider";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const enabled=()=>process.env.GAUR_WEB_PHOTO_LOOKUP==="true"&&Boolean(process.env.GOOGLE_CLOUD_VISION_API_KEY?.trim());
const failAuth=(e:unknown)=>e instanceof AdminAuthError?reply({error:"Admin session required."},e.status):reply({error:"Session verification unavailable."},503);
export async function GET(){
 try{await getVerifiedAdminContext();return reply({available:enabled()})}catch(e){return failAuth(e)}
}
export async function POST(req:Request){
 let ctx;try{ctx=await getVerifiedAdminContext()}catch(e){return failAuth(e)}
 if(!enabled())return reply({error:"Web photo lookup is not configured. Use local photo assist or manual details."},503);
 if(!isSameOriginMutation(req)||req.headers.get("x-gaur-photo-consent")!=="send-resized-photo")return reply({error:"Explicit consent is required for this lookup."},403);
 if(req.headers.get("content-type")!=="image/jpeg"||Number(req.headers.get("content-length"))>WEB_PHOTO_BYTES)return reply({error:"Choose a resized JPEG photo."},400);
 let image:Uint8Array;try{image=await readBounded(req.body,WEB_PHOTO_BYTES)}catch{return reply({error:"Photo is too large or could not be read."},400)}
 if(!validateWebJpeg(image))return reply({error:"Photo must be resized and metadata-free."},400);
 // Durable global UTC-day limit across all instances. Fail closed if migration is absent.
 try{const {data,error}=await ctx.service.rpc("gaur_reserve_web_photo_lookup");if(error||typeof data!=="boolean")return reply({error:"Web lookup is temporarily unavailable."},503);if(!data)return reply({error:"The daily web lookup limit has been reached. Continue manually."},429)}catch{return reply({error:"Web lookup is temporarily unavailable."},503)}
 try{
  const result=await requestWebPhotoReferences(image,process.env.GOOGLE_CLOUD_VISION_API_KEY!);
  return reply({result});
 }catch{return reply({error:"Web lookup is unavailable. Continue manually."},502)}
}
