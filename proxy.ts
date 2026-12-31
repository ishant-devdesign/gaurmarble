import {createServerClient} from "@supabase/ssr";
import {NextResponse,type NextRequest} from "next/server";
import {safeAdminReturn} from "@/lib/admin/device-return";

// Persist refreshed Supabase cookies, and convey only a validated return URL
// to protected layouts. Route handlers and RLS still verify session/revocation.
export async function proxy(request:NextRequest){
 const path=request.nextUrl.pathname;
 if(path==="/admin/sw.js"||path==="/admin/manifest.json"||path.startsWith("/admin/auth/"))return NextResponse.next();
 const forward=()=>{
  const requestHeaders=new Headers(request.headers);
  requestHeaders.set("x-gmg-admin-return",safeAdminReturn(path+request.nextUrl.search));
  return NextResponse.next({request:{headers:requestHeaders}});
 };
 let response=forward();
 if(path.startsWith("/api/admin/auth/callback")||!request.cookies.getAll().some(cookie=>/^sb-.+-auth-token(?:\.\d+)?$/.test(cookie.name)))return response;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return response;
 const client=createServerClient(url,key,{
  cookies:{
   getAll(){return request.cookies.getAll();},
   setAll(cookies){
    for(const cookie of cookies)request.cookies.set(cookie.name,cookie.value);
    response=forward();
    for(const cookie of cookies)response.cookies.set(cookie.name,cookie.value,cookie.options);
    response.headers.set("Cache-Control","private, no-store");
    response.headers.set("Pragma","no-cache");
   }
  }
 });
 try{await client.auth.getClaims();}catch{/* existing routes distinguish invalid auth from transient outages */}
 return response;
}
export const config={matcher:["/admin/:path*","/api/admin/:path*"]};
