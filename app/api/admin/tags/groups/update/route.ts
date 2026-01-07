import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth";

export async function POST(req: Request) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { id, name, slug, icon } = await req.json();

  if (!id || !icon) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const { data: group } = await supabase
    .from("tag_groups")
    .select("is_system")
    .eq("id", id)
    .single();

  if (!group) {
    return NextResponse.json({ error: "Group not found" }, { status: 404 });
  }

  const update: any = { icon };

  if (!group.is_system) {
    if (name) update.name = name;
    if (slug) update.slug = slug;
  }

  const { error } = await supabase
    .from("tag_groups")
    .update(update)
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
