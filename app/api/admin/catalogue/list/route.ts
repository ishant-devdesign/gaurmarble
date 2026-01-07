// app/api/admin/catalogue/list/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const supabase = await createSupabaseServerClient();

    const { searchParams } = new URL(req.url);

    const limit = Number(searchParams.get("limit") ?? 20);

    // ✅ composite cursor
    const cursorUpdatedAt = searchParams.get("cursorUpdatedAt");
    const cursorId = searchParams.get("cursorId");

    const q = searchParams.get("q")?.trim() || "";
    const mode = searchParams.get("mode");

    const status = searchParams.get("status");
    const tagIdsParam = searchParams.get("tagIds");
    const tagIds = tagIdsParam?.split(",").filter(Boolean) ?? [];

    let query = supabase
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
        entry_tags (
          tag_id,
          tags (
            id,
            name,
            tag_groups ( icon )
          )
        )
      `
      )
      // ✅ stable ordering
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit + 1);

    // ✅ composite cursor condition
    if (cursorUpdatedAt && cursorId) {
      query = query.or(
        `updated_at.lt.${cursorUpdatedAt},and(updated_at.eq.${cursorUpdatedAt},id.lt.${cursorId})`
      );
    }

    // Search
    if (q) {
      if (mode === "serial") {
        query = query.ilike("serial_number", `%${q}%`);
      } else {
        query = query.or(
          `serial_number.ilike.%${q}%,name.ilike.%${q}%,description.ilike.%${q}%`
        );
      }
    }

    // Status filter
    if (status === "draft" || status === "published") {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) throw error;

    const rawEntries = data ?? [];
    const hasMore = rawEntries.length > limit;

    // Tag AND-filter (unchanged)
    let entries = rawEntries;
    if (tagIds.length > 0) {
      entries = entries.filter((entry: any) => {
        const entryTagIds = entry.entry_tags?.map((et: any) => et.tag_id) ?? [];
        return tagIds.every((id) => entryTagIds.includes(id));
      });
    }

    const sliced = entries.slice(0, limit);

    return NextResponse.json({
      entries: sliced.map((e: any) => ({
        id: e.id,
        serial_number: e.serial_number,
        name: e.name,
        description: e.description,
        image_url: e.image_url,
        status: e.status,
        updated_at: e.updated_at,
        tags:
          e.entry_tags?.map((et: any) => ({
            id: et.tags.id,
            name: et.tags.name,
            group: { icon: et.tags.tag_groups.icon },
          })) ?? [],
      })),
      hasMore,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Failed to load catalogue" },
      { status: 500 }
    );
  }
}
