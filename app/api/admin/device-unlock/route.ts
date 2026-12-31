import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON,RegistrationResponseJSON } from "@simplewebauthn/server";
import { AdminAuthError,getVerifiedAdminContext } from "@/lib/supabase/auth";
import { isSameOriginMutation } from "@/lib/security/same-origin";
import { currentDeviceHash,deviceHash,deviceSecret,deviceRelyingParty,deviceStatus,DEVICE_COOKIE,DEVICE_LEASE_MS,getDeviceRow,isDeviceUnlocked,makePinHash,pinPattern,verifyPinHash,type DeviceRow } from "@/lib/admin/device-lock";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});
const fail=(message:string,status=400)=>reply({error:message},status);
type Context=Awaited<ReturnType<typeof getVerifiedAdminContext>>;
type Row=DeviceRow;
const expired=()=>new Date(Date.now()+2*60_000).toISOString();
const lease=()=>new Date(Date.now()+DEVICE_LEASE_MS).toISOString();
async function refreshDeviceCookie(req:Request){
 const jar=await cookies(),value=jar.get(DEVICE_COOKIE)?.value;
 if(value)jar.set(DEVICE_COOKIE,value,{httpOnly:true,secure:req.headers.get("origin")?.startsWith("https://")===true,sameSite:"strict",path:"/",maxAge:365*24*3600});
}

async function state(ctx:Context) {
 const row=await getDeviceRow(ctx.service,ctx.sessionId),hash=await currentDeviceHash();
 return {row,hash};
}
async function prepare(ctx:Context,row:Row|null,hash:string|null,req:Request){
 if(row?.enabled)throw new AdminAuthError(423,"Device lock already enabled");
 if(row&&hash===row.device_hash)return {row,hash:row.device_hash};
 const secret=deviceSecret(),nextHash=deviceHash(secret);
 // A pending/not-enabled row can be replaced; a protected login never can.
 let result;
 if(row)result=await ctx.service.from("admin_device_unlock").update({device_hash:nextHash,
  challenge:null,challenge_kind:null,challenge_expires_at:null}).eq("session_id",ctx.sessionId)
  .eq("enabled",false).eq("device_hash",row.device_hash).select("*").maybeSingle();
 else result=await ctx.service.from("admin_device_unlock").insert({session_id:ctx.sessionId,device_hash:nextHash}).select("*").single();
 if(result.error||!result.data)throw new AdminAuthError(503,"Device setup temporarily unavailable");
 (await cookies()).set(DEVICE_COOKIE,secret,{httpOnly:true,secure:req.headers.get("origin")?.startsWith("https://")===true,sameSite:"strict",path:"/",maxAge:365*24*3600});
 return {row:result.data as Row,hash:nextHash};
}
async function saveChallenge(ctx:Context,row:Row,hash:string,challenge:string,kind:"register"|"authenticate") {
 const {data,error}=await ctx.service.from("admin_device_unlock").update({challenge,challenge_kind:kind,challenge_expires_at:expired()})
  .eq("session_id",ctx.sessionId).eq("device_hash",hash).eq("lock_version",row.lock_version).eq("enabled",kind==="authenticate").select("session_id").maybeSingle();
 if(error||!data)throw new Error("Challenge generation failed");
}
async function consumeChallenge(ctx:Context,row:Row,hash:string,kind:"register"|"authenticate") {
 if(!row.challenge||row.challenge_kind!==kind||!row.challenge_expires_at||Date.parse(row.challenge_expires_at)<=Date.now())return null;
 const {data,error}=await ctx.service.from("admin_device_unlock").update({challenge:null,challenge_kind:null,challenge_expires_at:null})
  .eq("session_id",ctx.sessionId).eq("device_hash",hash).eq("lock_version",row.lock_version)
  .eq("challenge",row.challenge).gt("challenge_expires_at",new Date().toISOString()).select("session_id").maybeSingle();
 if(error)throw error;
 return data?row.challenge:null;
}
async function finishEnrollment(ctx:Context,row:Row,hash:string,fields:Record<string,unknown>){
 const {data,error}=await ctx.service.from("admin_device_unlock").update({...fields,enabled:true,dismissed:true,
  unlock_until:lease(),pin_attempts:0,lock_version:row.lock_version+1,challenge:null,challenge_kind:null,challenge_expires_at:null})
 .eq("session_id",ctx.sessionId).eq("device_hash",hash).eq("enabled",false).eq("lock_version",row.lock_version).select("*").maybeSingle();
 if(error)throw error;
 return data?reply(deviceStatus(data as Row,hash)):fail("Setup changed. Try again.",409);
}
export async function GET(){
 try {
  const ctx=await getVerifiedAdminContext({allowLocked:true}),{row,hash}=await state(ctx);
  return reply(deviceStatus(row,hash),row?.enabled&&(!hash||hash!==row.device_hash)?423:200);
 }catch(error){return fail("Login verification unavailable.",error instanceof AdminAuthError?error.status:503)}
}
export async function POST(req:Request){
 if(!isSameOriginMutation(req))return fail("Invalid origin.",403);
 try{
 const ctx=await getVerifiedAdminContext({allowLocked:true});
 // Cap untrusted assertion bodies before parsing; never log request payloads or PINs.
 const length=Number(req.headers.get("content-length")||0);
 if(length>32_768)return fail("Request too large.",413);
 const raw=await req.text();
 if(raw.length>32_768)return fail("Request too large.",413);
 let body;try{body=JSON.parse(raw)}catch{return fail("Invalid request.")}
 const action=body?.action;
 let {row,hash}=await state(ctx);
 const setup=()=>prepare(ctx,row,hash,req);
 if(action==="skip"){
   if(row?.enabled)return fail("Unlock the device first.",423);
   ({row,hash}=await setup());
   const result=await ctx.service.from("admin_device_unlock").update({dismissed:true}).eq("session_id",ctx.sessionId).eq("enabled",false).eq("device_hash",hash).select("*").maybeSingle();
   if(result.error)throw result.error;
   return result.data?reply(deviceStatus(result.data as Row,hash)):fail("Setup changed.",409);
 }
 if(action==="pin-enroll"||action==="register-options"){
   if(row?.enabled)return fail("Disable the existing protection after unlocking first.",409);
   ({row,hash}=await setup());
   if(action==="pin-enroll"){
    if(typeof body.pin!=="string"||!pinPattern.test(body.pin))return fail("Enter exactly four digits.");
    return finishEnrollment(ctx,row,hash,{pin_hash:await makePinHash(body.pin,ctx.sessionId,hash)});
   }
   const {rpID}=deviceRelyingParty(req.headers.get("origin"));
   const options=await generateRegistrationOptions({
    rpName:"Gaur Marble & Granite Admin",rpID,userID:new TextEncoder().encode(ctx.sessionId),
    userName:ctx.sessionId,userDisplayName:"GMG Admin device",attestationType:"none",timeout:60_000,
    authenticatorSelection:{authenticatorAttachment:"platform",residentKey:"discouraged",userVerification:"required"},
    supportedAlgorithmIDs:[-7,-257],
   });
   await saveChallenge(ctx,row,hash,options.challenge,"register");
   return reply({options});
 }
 if(!row||!hash||hash!==row.device_hash)return fail("This login has no matching trusted device. Sign in again by email.",423);
 if(action==="register-finish"){
   if(row.enabled)return fail("Device lock already enabled.",409);
   if(typeof body.pin!=="string"||!pinPattern.test(body.pin))return fail("Enter exactly four digits for the fallback PIN.");
   const challenge=await consumeChallenge(ctx,row,hash,"register");
   if(!challenge)return fail("Registration expired. Start again.",409);
   const {expectedOrigin,rpID}=deviceRelyingParty(req.headers.get("origin"));
   let verification;
   try {verification=await verifyRegistrationResponse({response:body.response as RegistrationResponseJSON,expectedChallenge:challenge,
    expectedOrigin,expectedRPID:rpID,requireUserVerification:true});}catch{return fail("Device verification was not successful.",401)}
   if(!verification.verified||!verification.registrationInfo)return fail("Device verification was not successful.",401);
   const credential=verification.registrationInfo.credential;
   const pin_hash=await makePinHash(body.pin,ctx.sessionId,hash);
   return finishEnrollment(ctx,row,hash,{credential_id:credential.id,credential_key:Buffer.from(credential.publicKey).toString("base64url"),credential_counter:credential.counter,pin_hash});
 }
 if(!row.enabled)return fail("Device lock not enabled.",409);
 if(action==="lock"){
   const {error}=await ctx.service.rpc("gaur_lock_admin_device",{p_session:ctx.sessionId,p_device_hash:hash});
   if(error)throw error;
   return reply({locked:true});
 }
 if(action==="renew"){
   if(!isDeviceUnlocked(row,hash))return fail("Unlock required.",423);
   const {data,error}=await ctx.service.rpc("gaur_renew_admin_device",{p_session:ctx.sessionId,p_device_hash:hash,p_version:row.lock_version});
   if(error)throw error;
   if(data===true)await refreshDeviceCookie(req);
   return data===true?reply({locked:false,leaseMs:DEVICE_LEASE_MS}):fail("Unlock required.",423);
 }
 if(action==="disable"){
   if(!isDeviceUnlocked(row,hash))return fail("Unlock first.",423);
   const result=await ctx.service.from("admin_device_unlock").update({enabled:false,dismissed:true,pin_hash:null,
    credential_id:null,credential_key:null,credential_counter:0,pin_attempts:0,challenge:null,challenge_kind:null,
    challenge_expires_at:null,unlock_until:null,lock_version:row.lock_version+1})
   .eq("session_id",ctx.sessionId).eq("device_hash",hash).eq("enabled",true).eq("lock_version",row.lock_version)
   .gt("unlock_until",new Date().toISOString()).select("*").maybeSingle();
   if(result.error)throw result.error;
   return result.data?reply(deviceStatus(result.data as Row,hash)):fail("Unlock first.",423);
 }
 if(isDeviceUnlocked(row,hash))return reply(deviceStatus(row,hash));
 if(action==="pin-unlock"){
   if(typeof body.pin!=="string"||!pinPattern.test(body.pin)||!row.pin_hash)return fail("Enter your four-digit PIN.");
   const {data,error}=await ctx.service.rpc("gaur_reserve_admin_pin",{p_session:ctx.sessionId,p_device_hash:hash,p_version:row.lock_version});
   if(error)throw error;
   if(data!==true)return fail("PIN attempts exhausted. Use device verification or sign in by email.",429);
   if(!await verifyPinHash(body.pin,ctx.sessionId,hash,row.pin_hash)){
     return fail("Incorrect PIN. Try again or sign in by email.",400);
   }
   const finish=await ctx.service.rpc("gaur_finish_admin_unlock",{p_session:ctx.sessionId,p_device_hash:hash,p_version:row.lock_version,p_counter:null});
   if(finish.error)throw finish.error;
   return finish.data===true?reply({locked:false,leaseMs:DEVICE_LEASE_MS}):fail("Unlock state changed. Try again.",409);
 }
 if(action==="auth-options"){
   if(!row.credential_id)return fail("Device verification is not set up.");
   const {rpID}=deviceRelyingParty(req.headers.get("origin"));
   const options=await generateAuthenticationOptions({rpID,timeout:60_000,userVerification:"required",
    allowCredentials:[{id:row.credential_id,transports:["internal"]}]});
   await saveChallenge(ctx,row,hash,options.challenge,"authenticate");
   return reply({options});
 }
 if(action==="auth-finish"){
   if(!row.credential_id||!row.credential_key)return fail("Device verification not set up.");
   const challenge=await consumeChallenge(ctx,row,hash,"authenticate");
   if(!challenge)return fail("Verification expired. Start again.",409);
   const {expectedOrigin,rpID}=deviceRelyingParty(req.headers.get("origin"));
   let verification;
   try {
    const response=body.response as AuthenticationResponseJSON;
    if(response.id!==row.credential_id)return fail("Device verification was not successful.",401);
    verification=await verifyAuthenticationResponse({response,expectedChallenge:challenge,expectedOrigin,expectedRPID:rpID,
      credential:{id:row.credential_id,publicKey:new Uint8Array(Buffer.from(row.credential_key,"base64url")),counter:row.credential_counter},
      requireUserVerification:true});
   }catch{return fail("Device verification was not successful.",401)}
   if(!verification.verified)return fail("Device verification was not successful.",401);
   const finish=await ctx.service.rpc("gaur_finish_admin_unlock",{p_session:ctx.sessionId,p_device_hash:hash,p_version:row.lock_version,p_counter:verification.authenticationInfo.newCounter});
   if(finish.error)throw finish.error;
   return finish.data===true?reply({locked:false,leaseMs:DEVICE_LEASE_MS}):fail("Unlock state changed. Try again.",409);
 }
 return fail("Invalid action.");
 }catch(error){
  if(error instanceof AdminAuthError)return fail(error.status===423?"Unlock required. Sign in by email to recover.":"Login verification unavailable.",error.status);
  if(error instanceof TypeError)return fail("Device verification is unavailable for this site or invalid input.");
  return fail("Device unlock temporarily unavailable.",503);
 }
}
