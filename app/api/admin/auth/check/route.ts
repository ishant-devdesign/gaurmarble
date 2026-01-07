// app/api/admin/auth/check/route.ts
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const { email } = await req.json();

  if (!email) {
    return NextResponse.json({ error: "Missing email" }, { status: 400 });
  }

  const { data } = await supabase
    .from("admin_emails")
    .select("id")
    .eq("email", email.toLowerCase())
    .maybeSingle();

  if (!data) {
    return NextResponse.json({ authorized: false }, { status: 200 });
  }

  return NextResponse.json({ authorized: true });
}
