import {NextResponse} from "next/server";
import {getVerifiedAdminContext,AdminAuthError} from "@/lib/supabase/auth";
import {uuidPattern} from "@/lib/admin/inventory";
const headers={"Cache-Control":"private, no-store"};
export async function GET(req:Request){
 try {
  const {supabase}=await getVerifiedAdminContext();
  const id=new URL(req.url).searchParams.get("requestId")??"";
  if(!uuidPattern.test(id))return NextResponse.json({error:"Invalid inquiry"},{status:400,headers});
  const {data,error}=await supabase.from("contact_messages").select("id,name,email,phone,message,created_at,status,deleted_at,quote_items,notification_status,notification_message_id,notification_mailbox_provider").eq("request_id",id).is("deleted_at",null).maybeSingle();
  if(error)throw error;
  if(!data)return NextResponse.json({error:"Inquiry no longer available"},{status:404,headers});
  return NextResponse.json({entry:data},{headers});
 }catch(error){return NextResponse.json({error:"Unable to open inquiry"},{status:error instanceof AdminAuthError?error.status:503,headers});}
}
