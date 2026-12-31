import {NextResponse} from "next/server";
import {getVerifiedAdminContext,AdminAuthError} from "@/lib/supabase/auth";
import {isSameOriginMutation} from "@/lib/security/same-origin";
import {getOrCreatePushKeys} from "@/lib/push/server";
import {parsePushRegistration} from "@/lib/push/subscription";
const headers={"Cache-Control":"private, no-store"};
const fail=(error:unknown)=>NextResponse.json({error:"Unable to update app notifications."},{status:error instanceof AdminAuthError?error.status:503,headers});
export async function GET(){
 try {
  const {service,sessionId}=await getVerifiedAdminContext();
  const {data,error}=await service.from("admin_push_subscriptions").select("session_id,detailed_preview").eq("session_id",sessionId).maybeSingle();
  if(error)throw error;
  return NextResponse.json({enabled:!!data,detailedPreview:data?.detailed_preview===true},{headers});
 }catch(error){return fail(error);}
}
export async function POST(req:Request){
 if(!isSameOriginMutation(req))return NextResponse.json({error:"Invalid request origin"},{status:403,headers});
 try{
  const {service,sessionId}=await getVerifiedAdminContext();
  const raw=await req.text();if(raw.length>4096)return NextResponse.json({error:"Invalid request"},{status:400,headers});
  const body=JSON.parse(raw);
  if(body.action==="prepare"){
   const keys=await getOrCreatePushKeys(service);
   return NextResponse.json({publicKey:keys.public_key},{headers});
  }
  if(body.action==="disable"){
   const {error}=await service.from("admin_push_subscriptions").delete().eq("session_id",sessionId);if(error)throw error;
   return NextResponse.json({enabled:false,detailedPreview:false},{headers});
  }
  if(body.action==="set-preview"){
   if(typeof body.detailedPreview!=="boolean")return NextResponse.json({error:"Select private or detailed previews."},{status:400,headers});
   const {data,error}=await service.from("admin_push_subscriptions").update({detailed_preview:body.detailedPreview})
    .eq("session_id",sessionId).select("detailed_preview").maybeSingle();
   if(error)throw error;
   if(!data)return NextResponse.json({error:"Enable alerts on this device first."},{status:409,headers});
   return NextResponse.json({enabled:true,detailedPreview:data.detailed_preview===true},{headers});
  }
  const sub=body.action==="enable"?parsePushRegistration(body.subscription):null;
  if(!sub||(body.detailedPreview!==undefined&&typeof body.detailedPreview!=="boolean"))return NextResponse.json({error:"Unsupported push subscription"},{status:400,headers});
  // Do not transfer another session's subscription. Require explicit new subscription on re-login.
  const {error}=await service.from("admin_push_subscriptions").upsert({session_id:sessionId,endpoint:sub.endpoint,p256dh:sub.keys.p256dh,auth:sub.keys.auth,detailed_preview:body.detailedPreview===true},{onConflict:"session_id"});
  if(error)throw error;
  return NextResponse.json({enabled:true,detailedPreview:body.detailedPreview===true},{headers});
 }catch(error){return fail(error);}
}
