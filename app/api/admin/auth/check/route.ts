// app/api/admin/auth/check/route.ts
import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function POST(req: Request) {
  const supabase = createServiceClient();
  const { email } = await req.json();

  if (typeof email !== "string" || email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
    return NextResponse.json({ error: "Missing email" }, { status: 400 });
  }

  const { data } = await supabase
    .from("admin_emails")
    .select("id")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();

  if (!data) {
    return NextResponse.json({ authorized: false }, { status: 200 });
  }

  return NextResponse.json({ authorized: true });
}
