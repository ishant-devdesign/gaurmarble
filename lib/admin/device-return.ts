const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function safeAdminReturn(target:string|null|undefined) {
 if(!target||target.length>512||!target.startsWith("/admin/")||target.startsWith("//")||target.includes("\\"))return "/admin/inventory";
 try{
  const parsed=new URL(target,"https://admin.invalid");
  if(parsed.origin!=="https://admin.invalid"||!/^\/admin\/(inventory|messages|tags|guides|settings|catalogue|entry)(?:\/[A-Za-z0-9_-]+)*\/?$/.test(parsed.pathname))return "/admin/inventory";
  const inquiry=parsed.searchParams.get("inquiry");
  return parsed.pathname+(parsed.pathname==="/admin/messages"&&inquiry&&uuid.test(inquiry)?`?inquiry=${encodeURIComponent(inquiry)}`:"");
 }catch{return "/admin/inventory"}
}
