// app/api/admin/catalogue/[id]/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { galleryBase } from "@/lib/catalogue/gallery";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();

    const { id } = await context.params; // ✅ FIX
    if (!id) {
      return NextResponse.json({ error: "Missing entry id" }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();

    const { data: entry, error } = await supabase
      .from("catalogue_entries")
      .select(
        `
        id,
        serial_number,
        name,
        description,
        image_url,
        status,
        updated_at,
        catalogue_entry_gallery(photo_urls),
        entry_tags (
          tags (
            id
          )
        )
      `
      )
      .eq("id", id)
      .single();

    if (error || !entry) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    const tagIds = entry.entry_tags?.map((et: any) => et.tags.id) ?? [];

    return NextResponse.json({
      entry: {
        id: entry.id,
        serial_number: entry.serial_number,
        name: entry.name,
        description: entry.description,
        image_url: entry.image_url,
        gallery_base: galleryBase(entry),
        status: entry.status,
        updated_at: entry.updated_at,
      },
      tagIds,
    });
  } catch (err: any) {
    console.error(err);

    if (err?.message?.includes("Unauthorized")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    return NextResponse.json(
      { error: "Failed to load entry" },
      { status: 500 }
    );
  }
}
