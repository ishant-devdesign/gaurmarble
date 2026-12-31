import { NextResponse } from "next/server";
import { AdminAuthError, getVerifiedAdminContext } from "@/lib/supabase/auth";
export async function GET(){
 try {
  await getVerifiedAdminContext();
  return NextResponse.json({active:true},{headers:{"Cache-Control":"private, no-store"}});
 }catch(error){
  const status=error instanceof AdminAuthError?error.status:503;
  return NextResponse.json({active:false,error:status===503?"Session verification unavailable":"Session ended or access denied"},{status,headers:{"Cache-Control":"private, no-store"}});
 }
}
