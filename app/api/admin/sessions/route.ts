import { NextResponse } from "next/server";
import { AdminAuthError,getVerifiedAdminContext } from "@/lib/supabase/auth";
const headers={"Cache-Control":"private, no-store"};
export async function GET(){
 try{
  const {service,sessionId,user}=await getVerifiedAdminContext();
  const {data:owners,error:ownerError}=await service.from("admin_owners").select("email");
  if(ownerError)throw ownerError;
  const ownerEmails=new Set((owners??[]).map(row=>row.email.toLowerCase()));
  const owner=ownerEmails.has(user.email!.toLowerCase());
  // Scheduled cleanup provides hard retention; this also repairs any overdue cleanup.
  await service.rpc("gaur_cleanup_admin_sessions");
  let query=service.from("admin_login_sessions")
    .select("session_id,user_id,email,device,browser,operating_system,ip_address,city,region,country,login_at,first_seen_at,last_active_at,ended_at,end_reason")
    .or(`ended_at.is.null,ended_at.gt.${new Date(Date.now()-24*60*60*1000).toISOString()}`)
    .order("last_active_at",{ascending:false}).limit(200);
  if(!owner)query=query.eq("user_id",user.id);
  const {data,error}=await query;
  if(error)throw error;
  const sessions=(data??[]).map(row=>({
    sessionId:row.session_id,email:row.email,device:row.device,browser:row.browser,os:row.operating_system,
    ip:row.ip_address,city:row.city,region:row.region,country:row.country,
    loginAt:row.login_at,firstSeenAt:row.first_seen_at,lastActiveAt:row.last_active_at,
    endedAt:row.ended_at,endReason:row.end_reason,current:row.session_id===sessionId,
    canEnd:!row.ended_at&&(row.user_id===user.id||(owner&&!ownerEmails.has(row.email.toLowerCase()))),
  }));
  return NextResponse.json({role:owner?"owner":"admin",sessions},{headers});
 }catch(error){
  const status=error instanceof AdminAuthError?error.status:503;
  return NextResponse.json({error:"Unable to load login sessions"},{status,headers});
 }
}
