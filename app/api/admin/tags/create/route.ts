// app/api/admin/tags/create/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  await requireAdmin();

  const supabase = await createSupabaseServerClient();
  const body = await req.json();

  const { group_id, name, slug } = body;

  if (!group_id || !name || !slug) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  // ✅ IMPORTANT CHANGE: select().single()
  const { data, error } = await supabase
    .from("tags")
    .insert({
      group_id,
      name,
      slug,
    })
    .select("id, name, slug")
    .single();

  if (error || !data) {
    console.error("Failed to create tag:", error);
    return NextResponse.json(
      { error: error?.message ?? "Failed to create tag" },
      { status: 400 }
    );
  }

  // ✅ Return the created tag so frontend can replace temp id
  return NextResponse.json({ tag: data });
}
