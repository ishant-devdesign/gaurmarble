import {NextResponse} from "next/server";
import { AdminAuthError,getVerifiedAdminContext } from "@/lib/supabase/auth";
import { uuidPattern } from "@/lib/admin/inventory";
import { normalizeMessageId,notificationThreadLink } from "@/lib/email/notification-thread";
import { resolveGmailThread } from "@/lib/email/gmail-thread";
import { business } from "@/lib/business";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const noStore={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
const fail=(status:number,error:string)=>NextResponse.json({error},{status,headers:noStore});
// Scope authorization to the currently approved Gaur Marble mailbox. Never
// accept arbitrary mailbox credentials, hosts, IDs or redirects from callers.
let minute=0,requests=0;
export async function GET(request:Request){
 try{
  const site=request.headers.get("sec-fetch-site");if(site&&site!=="same-origin")return fail(403,"Open the inquiry from its admin page.");
  const {service,supabase}=await getVerifiedAdminContext();
  const id=new URL(request.url).searchParams.get("id");
  if(!id||!uuidPattern.test(id))return fail(400,"Invalid inquiry.");
  const {data:row,error}=await supabase.from("contact_messages").select("notification_status,notification_message_id,notification_mailbox_provider").eq("id",id).maybeSingle();
  if(error||!row)return fail(404,"Inquiry not found.");
  const messageId=normalizeMessageId(row.notification_message_id);
  if(!messageId||row.notification_mailbox_provider!=="gmail"||!["sent","admin_sent"].includes(row.notification_status))return fail(404,"No confirmed Gmail notification exists for this inquiry.");
  const {data:settings,error:settingsError}=await service.from("system_settings").select("system_email,email_app_password,smtp_host").order("created_at",{ascending:true}).limit(1).single();
  if(settingsError||!settings)return fail(503,"Mail settings unavailable.");
  const mailbox=String(settings.system_email??"").trim().toLowerCase();
  const fallback=notificationThreadLink("gmail",messageId,mailbox)?.url;
  if(!fallback)return fail(503,"Mail link unavailable.");
  const redirect=(url:string)=>NextResponse.redirect(url,{status:303,headers:noStore});
  // Access permission was given for this specific mailbox, not future senders.
  if(mailbox!==business.email.toLowerCase()||!["smtp.gmail.com","smtp-relay.gmail.com"].includes(String(settings.smtp_host??"").toLowerCase())||typeof settings.email_app_password!=="string"||!settings.email_app_password)return redirect(fallback);
  const now=Math.floor(Date.now()/60000);if(now!==minute){minute=now;requests=0;}if(++requests>12)return redirect(fallback);
  const live=await resolveGmailThread(mailbox,settings.email_app_password,messageId);
  return redirect(live??fallback);
 }catch(error){if(error instanceof AdminAuthError)return fail(error.status,"Sign in to the admin panel first.");return fail(503,"Reply lookup unavailable. Use Search for notification in Gmail from the inquiry.");}
}
