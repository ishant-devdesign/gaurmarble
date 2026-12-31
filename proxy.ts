import {createServerClient} from "@supabase/ssr";
import {NextResponse,type NextRequest} from "next/server";

// Persist refreshed Supabase cookies before server components read them.
// This is not an authorization gate: route handlers and DB policy still validate
// every session, including remote revocation and optional device unlock.
export async function proxy(request:NextRequest){
 const path=request.nextUrl.pathname;
 if(path==="/admin/sw.js"||path==="/admin/manifest.json"||path.startsWith("/admin/auth/"))return NextResponse.next();
 if(!request.cookies.getAll().some(cookie=>/^sb-.+-auth-token(?:\.\d+)?$/.test(cookie.name)))return NextResponse.next();
 let response=NextResponse.next({request});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return response;
 const client=createServerClient(url,key,{
  cookies:{
   getAll(){return request.cookies.getAll();},
   setAll(cookies){
    for(const cookie of cookies)request.cookies.set(cookie.name,cookie.value);
    response=NextResponse.next({request});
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
