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
  const {data,error}=await service.from("admin_push_subscriptions").select("session_id").eq("session_id",sessionId).maybeSingle();
  if(error)throw error;
  return NextResponse.json({enabled:!!data},{headers});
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
   return NextResponse.json({enabled:false},{headers});
  }
  const sub=body.action==="enable"?parsePushRegistration(body.subscription):null;
  if(!sub)return NextResponse.json({error:"Unsupported push subscription"},{status:400,headers});
  // Do not transfer another session's subscription. Require explicit new subscription on re-login.
  const {error}=await service.from("admin_push_subscriptions").upsert({session_id:sessionId,endpoint:sub.endpoint,p256dh:sub.keys.p256dh,auth:sub.keys.auth},{onConflict:"session_id"});
  if(error)throw error;
  return NextResponse.json({enabled:true},{headers});
 }catch(error){return fail(error);}
}
