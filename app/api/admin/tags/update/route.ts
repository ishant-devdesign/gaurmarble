import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth";

export async function POST(req: Request) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { id, name, slug } = await req.json();

  if (!id || !name || !slug) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  // Ensure tag exists
  const { data: tag } = await supabase
    .from("tags")
    .select("id")
    .eq("id", id)
    .single();

  if (!tag) {
    return NextResponse.json({ error: "Tag not found" }, { status: 404 });
  }

  // Prevent slug collision with other tags
  const { data: conflict } = await supabase
    .from("tags")
    .select("id")
    .eq("slug", slug)
    .neq("id", id)
    .maybeSingle();

  if (conflict) {
    return NextResponse.json(
      { error: "Another tag already uses this name" },
      { status: 409 }
    );
  }

  const { error } = await supabase
    .from("tags")
    .update({ name, slug })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
