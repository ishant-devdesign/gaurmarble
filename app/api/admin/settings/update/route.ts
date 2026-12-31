import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth";

export async function POST(req: Request) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const body = await req.json();

  const {
    id,
    system_email,
    email_app_password,
    smtp_host,
    smtp_port,
    smtp_secure,
    from_name,
    reply_to,
  } = body;

  const { error } = await supabase
    .from("system_settings")
    .update({
      system_email,
      ...(typeof email_app_password === "string" && email_app_password.trim() ? { email_app_password: email_app_password.trim() } : {}),
      smtp_host,
      smtp_port,
      smtp_secure,
      from_name,
      reply_to,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
