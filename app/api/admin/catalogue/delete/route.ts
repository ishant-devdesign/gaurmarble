// app/api/admin/catalogue/delete/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteImageByUrl } from "@/lib/storage/images";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const supabase = await createSupabaseServerClient();

    const { entryId } = await req.json();

    if (!entryId) {
      return NextResponse.json({ error: "Missing entryId" }, { status: 400 });
    }

    // 1️⃣ Fetch entry to get image_url
    const { data: entry, error: fetchError } = await supabase
      .from("catalogue_entries")
      .select("id, image_url")
      .eq("id", entryId)
      .single();

    if (fetchError || !entry) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    // 2️⃣ Delete image (best effort, same philosophy as replaceEntryImage)
    if (entry.image_url) {
      try {
        await deleteImageByUrl(entry.image_url);
      } catch (err) {
        console.error("Image delete failed:", err);
        // We STOP here to avoid orphan DB deletes
        return NextResponse.json(
          { error: "Failed to delete image" },
          { status: 500 }
        );
      }
    }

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
