// app/api/admin/tags/groups/impact/route.ts
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth";

export async function POST(req: Request) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { id } = await req.json();

  const { data: tags } = await supabase
    .from("tags")
    .select("id")
    .eq("group_id", id);

  if (!tags || tags.length === 0) {
    return NextResponse.json({ tagCount: 0, entryCount: 0 });
  }

  const tagIds = tags.map((t) => t.id);

  const { count } = await supabase
    .from("entry_tags")
    .select("*", { count: "exact", head: true })
    .in("tag_id", tagIds);

  return NextResponse.json({
    tagCount: tags.length,
    entryCount: count ?? 0,
  });
}
