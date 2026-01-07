import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth";

export async function POST(req: Request) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { id } = await req.json();

  if (!id) {
    return NextResponse.json({ error: "Missing tag id" }, { status: 400 });
  }

  // Fetch tag + group
  const { data: tag } = await supabase
    .from("tags")
    .select("id, group_id")
    .eq("id", id)
    .single();

  if (!tag) {
    return NextResponse.json({ error: "Tag not found" }, { status: 404 });
  }

  const { data: group } = await supabase
    .from("tag_groups")
    .select("id, is_system")
    .eq("id", tag.group_id)
    .single();

  // System group must always have ≥ 1 tag
  if (group?.is_system) {
    const { count } = await supabase
      .from("tags")
      .select("*", { count: "exact", head: true })
      .eq("group_id", group.id);

    if (count === 1) {
      return NextResponse.json(
        { error: "System group must have at least one tag" },
        { status: 403 }
      );
    }
  }

  // ✅ NEW BEHAVIOR:
  // Remove tag from all catalogue entries
  const { error: unlinkError } = await supabase
    .from("entry_tags")
    .delete()
    .eq("tag_id", id);

  if (unlinkError) {
    return NextResponse.json(
      { error: "Failed to unlink tag from entries" },
      { status: 500 }
    );
  }

  // Delete the tag itself
  const { error: deleteError } = await supabase
    .from("tags")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return NextResponse.json(
      { error: "Failed to delete tag" },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
