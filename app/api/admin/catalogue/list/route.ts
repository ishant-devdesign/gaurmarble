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

    // 🔁 pagination (page-based)
    const pageParam = searchParams.get("page");
    const page = pageParam ? Number(pageParam) : null;
    const isPaged = Number.isFinite(page) && page! > 0;

    // 🔁 cursor-based pagination
    const cursorUpdatedAt = searchParams.get("cursorUpdatedAt");
    const cursorId = searchParams.get("cursorId");

    // 🔍 search
    const q = searchParams.get("q")?.trim() || "";
    const mode = searchParams.get("mode");

    // 🎛 filters
    const status = searchParams.get("status");
    const tagIdsParam = searchParams.get("tagIds");
    const tagIds = tagIdsParam?.split(",").filter(Boolean) ?? [];

    /* ======================================================
       PAGE-BASED PAGINATION (ADMIN)
    ====================================================== */
    if (isPaged) {
      const from = (page! - 1) * limit;
      const to = from + limit - 1;

      let baseQuery = supabase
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
        `,
          { count: "exact" }
        )
        .order("updated_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to);

      // 🔍 search
      if (q) {
        if (mode === "serial") {
          baseQuery = baseQuery.ilike("serial_number", `%${q}%`);
        } else {
          baseQuery = baseQuery.or(
            `serial_number.ilike.%${q}%,name.ilike.%${q}%,description.ilike.%${q}%`
          );
        }
      }

      // 🎛 status filter
      if (status === "draft" || status === "published") {
        baseQuery = baseQuery.eq("status", status);
      }

      const { data, error, count } = await baseQuery;
      if (error) throw error;

      let entries = data ?? [];

      // 🧩 AND tag filter (same behavior as cursor mode)
      if (tagIds.length > 0) {
        entries = entries.filter((entry: any) => {
          const entryTagIds =
            entry.entry_tags?.map((et: any) => et.tag_id) ?? [];
          return tagIds.every((id) => entryTagIds.includes(id));
        });
      }

      return NextResponse.json({
        entries: entries.map((e: any) => ({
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
        totalCount: count ?? 0,
      });
    }

    /* ======================================================
       CURSOR-BASED PAGINATION (LEGACY / INFINITE SCROLL)
    ====================================================== */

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
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit + 1);

    // composite cursor
    if (cursorUpdatedAt && cursorId) {
      query = query.or(
        `updated_at.lt.${cursorUpdatedAt},and(updated_at.eq.${cursorUpdatedAt},id.lt.${cursorId})`
      );
    }

    // search
    if (q) {
      if (mode === "serial") {
        query = query.ilike("serial_number", `%${q}%`);
      } else {
        query = query.or(
          `serial_number.ilike.%${q}%,name.ilike.%${q}%,description.ilike.%${q}%`
        );
      }
    }

    // status filter
    if (status === "draft" || status === "published") {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) throw error;

    const rawEntries = data ?? [];
    const hasMore = rawEntries.length > limit;

    let entries = rawEntries;

    // AND tag filter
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
