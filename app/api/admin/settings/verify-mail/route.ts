import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { AdminAuthError, getVerifiedAdminContext } from "@/lib/supabase/auth";
import { smtpHealthConfig } from "@/lib/email/smtp-health";
import { SITE_URL } from "@/lib/seo";
export const runtime="nodejs";

let lastCheck=0;
export async function POST(request:Request){
  const response=(status:number,error:string)=>NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
  try{
    const origin=request.headers.get("origin");
    if(origin!==new URL(request.url).origin&&origin!==new URL(SITE_URL).origin)return response(403,"Use the settings page to run this check.");
    const {user,service}=await getVerifiedAdminContext();
    const {data:owner,error:ownerError}=await service.from("admin_owners").select("email").eq("email",user.email!.toLowerCase()).maybeSingle();
    if(ownerError)return response(503,"Owner access could not be verified.");
    if(!owner)return response(403,"Only the account owner can check the saved mail connection.");
    if(Date.now()-lastCheck<15000)return response(429,"Please wait a few seconds before checking again.");
    lastCheck=Date.now();
    const {data,error}=await service.from("system_settings").select("system_email,email_app_password,smtp_host,smtp_port,smtp_secure").order("created_at",{ascending:true}).limit(1).single();
    if(error)return response(503,"Saved mail settings could not be loaded.");
    const config=smtpHealthConfig(data);
    if(!config)return response(400,"Check the saved mailbox, app password, supported SMTP host, port and SSL setting.");
    const {auth,...other}=config;
    const transport=nodemailer.createTransport({...other,auth:{user:auth.user,pass:auth.password}});
    try{
      await transport.verify();
      return NextResponse.json({success:true,message:"SMTP login accepted. No email was sent."},{headers:{"Cache-Control":"no-store"}});
    }catch{
      return response(502,"SMTP did not accept the saved connection. Check the app password, host and port; no email was sent.");
    }finally{
      transport.close();
    }
  }catch(error){
    if(error instanceof AdminAuthError)return response(error.status,"Admin session verification required.");
    return response(503,"Unable to verify connection right now.");
  }
}
