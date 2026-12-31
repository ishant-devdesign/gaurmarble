import { NextResponse } from "next/server";
import { AdminAuthError,getVerifiedAdminContext } from "@/lib/supabase/auth";
import { isSameOriginMutation } from "@/lib/security/same-origin";
import { uuidPattern } from "@/lib/admin/inventory";
const headers={"Cache-Control":"private, no-store"};
export async function POST(req:Request){
 try{
  if(!isSameOriginMutation(req))return NextResponse.json({error:"Invalid origin"},{status:403,headers});
  const body=await req.json();
  const {service,sessionId,user}=await getVerifiedAdminContext({allowLocked:body?.sessionId==="current"});
  const target=body?.sessionId==="current"?sessionId:body?.sessionId;
  if(typeof target!=="string"||!uuidPattern.test(target))return NextResponse.json({error:"Invalid session"},{status:400,headers});
  const endCurrent=body?.sessionId==="current";
  if(target===sessionId&&!endCurrent)return NextResponse.json({error:"Use Sign out here to end the current session"},{status:400,headers});
  const {data,error}=await service.rpc("gaur_end_admin_session",{p_actor_session:sessionId,p_actor_user:user.id,p_target_session:target,p_end_current:endCurrent});
  if(error)throw error;
  if(data!==true)return NextResponse.json({error:"Session cannot be ended"},{status:403,headers});
  return NextResponse.json({success:true,current:endCurrent},{headers});
 }catch(error){
  const status=error instanceof AdminAuthError?error.status:503;
  return NextResponse.json({error:"Unable to end session"},{status,headers});
 }
}
