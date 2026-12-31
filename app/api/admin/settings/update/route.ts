import { NextResponse } from "next/server";
import { AdminAuthError,getVerifiedAdminContext } from "@/lib/supabase/auth";
import { uuidPattern } from "@/lib/admin/inventory";
import { validateMailSettingsUpdate } from "@/lib/email/smtp-health";
import { readBounded } from "@/lib/catalogue/web-photo-assist";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
 try{
  const origin=req.headers.get("origin"),site=req.headers.get("sec-fetch-site");
  if(origin!==new URL(req.url).origin||(site&&site!=="same-origin")||req.headers.get("content-type")?.split(";")[0]!=="application/json")return reply({error:"Use the settings page to save mail settings."},403);
  const {service,user,sessionId}=await getVerifiedAdminContext();
  let raw:unknown;try{raw=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await readBounded(req.body,16*1024)))}catch{return reply({error:"Invalid mail settings."},400)}
  const id=(raw as {id?:unknown}|null)?.id,clean=validateMailSettingsUpdate(raw);
  if(typeof id!=="string"||!uuidPattern.test(id)||!clean)return reply({error:"Enter a supported SMTP host, port 465/587 with matching TLS, and valid mailbox and reply-to details."},400);
  // Atomic RPC checks the actual login session and owner at mutation time. No secret is returned.
  const {data,error}=await service.rpc("gaur_update_mail_settings",{p_session_id:sessionId,p_user_id:user.id,p_email:user.email,p_id:id,p_system_email:clean.email,p_smtp_host:clean.host,p_smtp_port:clean.port,p_smtp_secure:clean.secure,p_from_name:clean.fromName,p_reply_to:clean.replyTo,p_new_password:clean.password});
  if(error?.code==="42501")return reply({error:"Only the account owner can change mail settings."},403);
  if(error?.code==="22023"||error?.code==="23514")return reply({error:"Changing the mail host or mailbox requires a new app password and valid supported SMTP details."},400);
  if(error||data!==true)return reply({error:"Mail settings could not be saved. Reopen settings and try again."},503);
  return reply({success:true});
 }catch(e){if(e instanceof AdminAuthError)return reply({error:"Admin session verification required."},e.status);return reply({error:"Unable to save mail settings."},503)}
}
