import webpush from "web-push";
import type {createServiceClient} from "@/lib/supabase/service";
import {inquiryPushPayload,parsePushRegistration} from "./subscription.ts";
import type {InquiryShare} from "../inquiry/whatsapp-share.ts";
type Service=ReturnType<typeof createServiceClient>;
export async function getOrCreatePushKeys(service:Service) {
 let {data,error}=await service.from("admin_push_keys").select("public_key,private_key").eq("singleton",true).maybeSingle();
 if(error)throw error;
 if(!data){
  const keys=webpush.generateVAPIDKeys();
  const {error:insertError}=await service.from("admin_push_keys").insert({singleton:true,public_key:keys.publicKey,private_key:keys.privateKey});
  if(insertError&&insertError.code!=="23505")throw insertError;
  const next=await service.from("admin_push_keys").select("public_key,private_key").eq("singleton",true).single();
  if(next.error||!next.data)throw next.error??new Error("Push not configured");
  data=next.data;
 }
 return data;
}
export async function notifyInquiryPush(service:Service,requestId:string,send:typeof webpush.sendNotification=webpush.sendNotification) {
 try{
  // No subscribers/keys until explicit device opt-in. Private previews are always generic.
  const {data:keys,error}=await service.from("admin_push_keys").select("public_key,private_key").eq("singleton",true).abortSignal(AbortSignal.timeout(3000)).maybeSingle();
  if(error||!keys)return;
  const {data:targets,error:claimError}=await service.rpc("gaur_claim_push_alert",{p_request_id:requestId}).abortSignal(AbortSignal.timeout(3000));
  if(claimError||!Array.isArray(targets))return;
  // Fetch the saved inquiry only when a claimed subscriber explicitly enabled
  // detailed previews. A failed lookup falls back to private alerts.
  let inquiry:InquiryShare|null=null;
  if(targets.some(row=>row.detailed_preview===true)){
   try{
    const stored=await service.from("contact_messages").select("name,email,phone,message,quote_items")
      .eq("request_id",requestId).abortSignal(AbortSignal.timeout(3000)).maybeSingle();
    if(!stored.error&&stored.data)inquiry=stored.data as InquiryShare;
   }catch{/* private fallback */}
  }
  await Promise.allSettled(targets.map(async(row)=>{
   const sub=parsePushRegistration({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth}});
   if(!sub)return;
   try {
    await send(sub,inquiryPushPayload(requestId,row.detailed_preview===true?inquiry:null),{TTL:3600,urgency:"normal",timeout:5000,vapidDetails:{subject:"mailto:marblegaur@gmail.com",publicKey:keys.public_key,privateKey:keys.private_key}});
   }catch(e){
    const status=(e as {statusCode?:number}).statusCode;
    if(status===404||status===410)await service.from("admin_push_subscriptions").delete().eq("session_id",row.session_id).eq("endpoint",row.endpoint);
   }
  }));
 }catch{console.warn("Inquiry stored; app notification unavailable");}
}
