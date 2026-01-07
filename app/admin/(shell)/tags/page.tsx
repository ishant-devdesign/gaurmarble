import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TagsClient from "./TagsClient";

export const dynamic = "force-dynamic";

export default async function TagsPage() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: groups, error } = await supabase
    .from("tag_groups")
    .select(
      `
      id,
      name,
      slug,
      icon,
      is_system,
      created_at,
      tags (
        id,
        name,
        slug
      )
    `
    )
    .order("is_system", { ascending: false })
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error("Failed to load tag groups");
  }

  return <TagsClient initialGroups={groups ?? []} />;
}
