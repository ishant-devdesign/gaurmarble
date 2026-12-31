import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { providerForHost } from "@/lib/admin/inbox";
import { requireAdmin } from "@/lib/supabase/auth";

export async function GET() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("system_settings")
    .select("id,system_email,smtp_host,smtp_port,smtp_secure,from_name,reply_to")
    .order("created_at", { ascending: true })
    .limit(1)
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to load settings" },
      { status: 500 }
    );
  }

  return NextResponse.json({ settings: { id: data.id, system_email: data.system_email, smtp_host: data.smtp_host, smtp_port: data.smtp_port, smtp_secure: data.smtp_secure, from_name: data.from_name, reply_to: data.reply_to, provider: providerForHost(data.smtp_host) } });
}
