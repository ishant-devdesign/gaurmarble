// lib/db/tags.ts

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getAllTagGroupsWithTags() {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("tag_groups")
    .select(
      `
      id,
      name,
      slug,
      icon,
      is_system,
      tags (
        id,
        name,
        slug
      )
    `
    )
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}

export async function getTagIdsForEntry(entryId: string) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("entry_tags")
    .select("tag_id")
    .eq("entry_id", entryId);

  if (error) {
    throw error;
  }

  return data.map((row) => row.tag_id);
}

export async function replaceEntryTags(entryId: string, tagIds: string[]) {
  const supabase = await createSupabaseServerClient();

  // 1️⃣ Delete existing relations
  const { error: deleteError } = await supabase
    .from("entry_tags")
    .delete()
    .eq("entry_id", entryId);

  if (deleteError) {
    throw deleteError;
  }

  // 2️⃣ Insert new relations (if any)
  if (tagIds.length > 0) {
    const rows = tagIds.map((tagId) => ({
      entry_id: entryId,
      tag_id: tagId,
    }));

    const { error: insertError } = await supabase
      .from("entry_tags")
      .insert(rows);

    if (insertError) {
      throw insertError;
    }
  }
}

export async function getTagIdsBySlugs(slugs: string[]) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("tags")
    .select("id, slug")
    .in("slug", slugs);

  if (error) throw error;

  return data.map((t) => t.id);
}
