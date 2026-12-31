import { NextResponse } from "next/server";
import { AdminAuthError,getVerifiedAdminContext } from "@/lib/supabase/auth";
import { isSameOriginMutation } from "@/lib/security/same-origin";
import { readBounded } from "@/lib/catalogue/web-photo-assist";
import { MATERIAL_SEARCH_MAX_BYTES,requestMaterialSearch,validateMaterialQuery } from "@/lib/catalogue/material-search";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
 try{await getVerifiedAdminContext()}catch(e){return reply({error:"Admin session required."},e instanceof AdminAuthError?e.status:503)}
 if(!isSameOriginMutation(req)||req.headers.get("x-gaur-material-consent")!=="search-stone-name")return reply({error:"Use the explicit stone name search action."},403);
 if(req.headers.get("content-type")!=="text/plain;charset=UTF-8"||Number(req.headers.get("content-length"))>MATERIAL_SEARCH_MAX_BYTES)return reply({error:"Enter only a stone name."},400);
 let name:string|null;
 try{name=validateMaterialQuery(new TextDecoder("utf-8",{fatal:true}).decode(await readBounded(req.body,MATERIAL_SEARCH_MAX_BYTES)))}catch{return reply({error:"Enter only a stone name."},400)}
 if(!name)return reply({error:"Enter a stone name, without contact details, web addresses or search operators."},400);
 try{return reply(await requestMaterialSearch(name))}catch{return reply({error:"Online reference search is unavailable. Continue with local suggestions or try again later."},502)}
}
