// app/api/admin/messages/delete/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const supabase = await createSupabaseServerClient();
    const body = await req.json();
    const ids: string[] = Array.isArray(body.ids)
      ? body.ids
      : [body.id].filter(Boolean);

    if (ids.length === 0) {
      return NextResponse.json({ error: "No ids provided" }, { status: 400 });
    }

    const { error } = await supabase
      .from("contact_messages")
      .update({ deleted_at: new Date().toISOString() })
      .in("id", ids);

    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
