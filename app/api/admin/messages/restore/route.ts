import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const { ids } = await req.json();
    if (!ids?.length) {
      return NextResponse.json({ error: "No ids" }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("contact_messages")
      .update({
        deleted_at: null,
        status: "read",
      })
      .in("id", ids);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("restore error", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
