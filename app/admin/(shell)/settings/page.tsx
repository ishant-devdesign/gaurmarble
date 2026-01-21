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
        ...settings,
        provider: settings?.provider ?? "gmail",
      }}
    />
  );
}
