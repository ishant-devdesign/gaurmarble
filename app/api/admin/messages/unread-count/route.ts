// app/api/admin/messages/unread-count/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { count } = await supabase
    .from("contact_messages")
    .select("*", { count: "exact", head: true })
    .eq("status", "new")
    .is("deleted_at", null);

  return NextResponse.json({ count: count ?? 0 });
}
