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

  const { count } = await supabase
    .from("entry_tags")
    .select("*", { count: "exact", head: true })
    .eq("tag_id", id);

  return NextResponse.json({
    entryCount: count ?? 0,
  });
}
