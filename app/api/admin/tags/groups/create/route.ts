// app/api/admin/tags/groups/create/route.ts
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth";

export async function POST(req: Request) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { name, slug, icon } = await req.json();

  if (!name || !slug || !icon) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const { data: exists } = await supabase
    .from("tag_groups")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (exists) {
    return NextResponse.json(
      { error: "Group already exists" },
      { status: 409 }
    );
  }

  const { data, error } = await supabase
    .from("tag_groups")
    .insert({
      name,
      slug,
      icon,
      is_system: false,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ group: { ...data, tags: [] } });
}
