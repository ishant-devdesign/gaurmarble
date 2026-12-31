import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import SettingsClient from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: settings, error } = await supabase
    .from("system_settings")
    .select("*")
    .single();

  if (error) {
    throw new Error("Failed to load settings");
  }

  return (
    <SettingsClient
      initialSettings={{
        id: settings.id, system_email: settings.system_email, smtp_host: settings.smtp_host,
        smtp_port: settings.smtp_port, smtp_secure: settings.smtp_secure,
        from_name: settings.from_name, reply_to: settings.reply_to,
        provider: settings?.provider ?? "gmail",
      }}
    />
  );
}
