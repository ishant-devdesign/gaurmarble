// app/api/admin/auth/callback/route.ts
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  // magic-link token may be 'token_hash' or 'token' depending on template/provider
  const token_hash =
    url.searchParams.get("token_hash") || url.searchParams.get("token");
  const type = url.searchParams.get("type");

  const supabase = await createSupabaseServerClient();

  try {
    if (code) {
      // OAuth / PKCE code exchange
      // This expects the PKCE code_verifier/cookies to be available to server client
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        console.error("Auth callback (code) error:", error.message);
        return NextResponse.redirect(new URL("/admin", req.url));
      }
      // cookies written by createServerClient; redirect to protected area
      return NextResponse.redirect(new URL("/admin/inventory", req.url));
    }

    if (token_hash) {
      // Magic link / token_hash flow (server-side verification)
      // `type` is usually "email" for magic links but we pass it if present
      const payload: Record<string, any> = { token_hash };
      if (type) payload.type = type;

      // verifyOtp will exchange the token and set the session cookie server-side
      const { error } = await supabase.auth.verifyOtp(payload);
      if (error) {
        console.error("Auth callback (token_hash) error:", error.message);
        return NextResponse.redirect(new URL("/admin", req.url));
      }

      return NextResponse.redirect(new URL("/admin/inventory", req.url));
    }

    // No recognizable params — fallback to admin landing
    return NextResponse.redirect(new URL("/admin", req.url));
  } catch (err: any) {
    console.error("Unexpected auth callback error:", err?.message ?? err);
    return NextResponse.redirect(new URL("/admin", req.url));
  }
}
