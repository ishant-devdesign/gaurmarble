// app/api/admin/catalogue/delete/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const supabase = await createSupabaseServerClient();

    const { entryId } = await req.json();

    if (!entryId) {
      return NextResponse.json({ error: "Missing entryId" }, { status: 400 });
    }

    // Confirm entry exists. The database cascades gallery metadata.
    const { data: entry, error: fetchError } = await supabase
      .from("catalogue_entries")
      .select("id")
      .eq("id", entryId)
      .single();

    if (fetchError || !entry) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    // Retain storage objects. Published guides may still reference a photo and
    // a failed DB delete must never destroy the entry's image. Storage cleanup
    // is an independent reviewed operation, not part of catalogue deletion.
    // 3️⃣ Delete DB row (entry_tags cascade automatically)
    const { error: deleteError } = await supabase
      .from("catalogue_entries")
      .delete()
      .eq("id", entryId);

    if (deleteError) {
      return NextResponse.json(
        { error: "Failed to delete entry" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error(err);

    if (err?.message?.includes("Unauthorized")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
