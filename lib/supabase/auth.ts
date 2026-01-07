// lib/supabase/auth.ts

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./server";

export async function requireAdmin() {
  const supabase = await createSupabaseServerClient();

  // 1. Get logged-in user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    redirect("/admin");
  }

  // 2. Check allowlist
  const { data: admin } = await supabase
    .from("admin_emails")
    .select("id")
    .eq("email", user.email)
    .single();

  if (!admin) {
    throw new Error("Unauthorized: Not an admin");
  }

  return user;
}
