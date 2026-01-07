// app/api/admin/tags/groups/delete/route.ts
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth";

export async function POST(req: Request) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { id } = await req.json();

  const { data: group } = await supabase
    .from("tag_groups")
    .select("is_system")
    .eq("id", id)
    .single();

  if (!group) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (group.is_system) {
    return NextResponse.json({ error: "System group" }, { status: 403 });
  }

  const { data: tags } = await supabase
    .from("tags")
    .select("id")
    .eq("group_id", id);

  if (tags?.length) {
    const { count } = await supabase
      .from("entry_tags")
      .select("*", { count: "exact", head: true })
      .in(
        "tag_id",
        tags.map((t) => t.id)
      );

    if (count && count > 0) {
      return NextResponse.json({ error: "Tags in use" }, { status: 409 });
    }

    await supabase.from("tags").delete().eq("group_id", id);
  }

  await supabase.from("tag_groups").delete().eq("id", id);

  return NextResponse.json({ success: true });
}
