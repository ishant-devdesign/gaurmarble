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

  // Add new associations before removing obsolete ones; a failed insert should
  // never wipe an existing entry's classification. Unique(entry_id, tag_id)
  // makes retrying the addition idempotent.
  const { data: current, error: readError } = await supabase.from("entry_tags").select("tag_id").eq("entry_id",entryId);
  if (readError) throw readError;
  const previous = new Set((current??[]).map(row=>row.tag_id));
  const desired = new Set(tagIds);
  const additions = [...desired].filter(id=>!previous.has(id));
  const removals = [...previous].filter(id=>!desired.has(id));
  if (additions.length) {
    const {error} = await supabase.from("entry_tags").upsert(additions.map(tag_id=>({entry_id:entryId,tag_id})),{onConflict:"entry_id,tag_id",ignoreDuplicates:true});
    if(error)throw error;
  }
  if (removals.length) {
    const {error}=await supabase.from("entry_tags").delete().eq("entry_id",entryId).in("tag_id",removals);
    if(error)throw error;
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
