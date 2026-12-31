import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createSupabaseServerClient } from "./server";
import { createServiceClient } from "./service";
import { sessionMetadata } from "@/lib/admin/session-metadata";
import { safeAdminReturn } from "@/lib/admin/device-return";
import { currentDeviceHash, getDeviceRow, isDeviceUnlocked } from "@/lib/admin/device-lock";
import { uuidPattern } from "@/lib/admin/inventory";
export class AdminAuthError extends Error { constructor(public status:401|403|423|503,message:string){super(message);} }

export async function getVerifiedAdminContext(options:{allowLocked?:boolean}={}) {
 try {
  const supabase=await createSupabaseServerClient();
  // getUser contacts Supabase Auth; getClaims verifies the JWT, including session_id.
  // Never trust getSession() alone or any client-supplied device/session identifiers.
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError && (userError.name==="AuthRetryableFetchError" || (userError.status??0)>=500))throw new AdminAuthError(503,"Session verification temporarily unavailable");
  if(userError||!user?.email)throw new AdminAuthError(401,"Sign in required");
  const {data:claimsData,error:claimsError}=await supabase.auth.getClaims();
  if(claimsError && (claimsError.name==="AuthRetryableFetchError" || (claimsError.status??0)>=500))throw new AdminAuthError(503,"Session verification temporarily unavailable");
  const claims=claimsData?.claims;
  const sessionId=claims?.session_id;
  if(claimsError||typeof sessionId!=="string"||!uuidPattern.test(sessionId)||claims?.sub!==user.id)
    throw new AdminAuthError(401,"Invalid login session");
  const service=createServiceClient();
  const metadata=sessionMetadata(await headers(),process.env.VERCEL==="1");
  // Atomic server-only enrollment: confirms current Auth session, allowlist and tombstone.
  const {data:active,error}=await service.rpc("gaur_record_admin_session",{
    p_session_id:sessionId,p_user_id:user.id,p_email:user.email,
    p_device:metadata.device,p_browser:metadata.browser,p_os:metadata.os,
    p_ip:metadata.ip,p_city:metadata.city,p_region:metadata.region,p_country:metadata.country,
  });
  if(error)throw new AdminAuthError(503,"Session verification temporarily unavailable");
  if(active!==true)throw new AdminAuthError(403,"Session ended or access not authorized");
  if (!options.allowLocked) {
    const row=await getDeviceRow(service,sessionId);
    if (!isDeviceUnlocked(row,await currentDeviceHash())) throw new AdminAuthError(423,"Device unlock required");
  }
  return {user,sessionId,service,supabase};
 }catch(error){
  if(error instanceof AdminAuthError)throw error;
  throw new AdminAuthError(503,"Session verification temporarily unavailable");
 }
}
export async function requireAdmin() {
 try { return (await getVerifiedAdminContext()).user; }
 catch(error) {
  if(error instanceof AdminAuthError&&error.status===423)redirect("/admin/unlock?returnTo="+encodeURIComponent(safeAdminReturn((await headers()).get("x-gmg-admin-return"))));
  if(error instanceof AdminAuthError&&error.status!==503)redirect("/admin");
  throw error;
 }
}
