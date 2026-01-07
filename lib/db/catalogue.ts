// lib/db/catalogue.ts

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Create a new catalogue entry in DRAFT state
 * Used when admin starts "Add new entry"
 */
export async function createDraftEntry(input: {
  serialNumber: string;
  name: string;
  description?: string | null;
}) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("catalogue_entries")
    .insert({
      serial_number: input.serialNumber,
      name: input.name,
      description: input.description ?? null,
      status: "draft",
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Update basic details of an entry (name, serial, description)
 * Used in edit flow step 1
 */
export async function updateEntryDetails(
  entryId: string,
  input: {
    serialNumber: string;
    name: string;
    description?: string | null;
  }
) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("catalogue_entries")
    .update({
      serial_number: input.serialNumber,
      name: input.name,
      description: input.description ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", entryId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Fetch a single entry by ID
 * Used for edit screen + admin preview
 */
export async function getEntryById(entryId: string) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("catalogue_entries")
    .select("*")
    .eq("id", entryId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Fetch all PUBLISHED entries
 * Used by public catalogue page (non-paginated)
 */
export async function getPublishedEntries() {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("catalogue_entries")
    .select("*")
    .eq("status", "published")
    .order("updated_at", { ascending: false });

  if (error) {
    throw error;
  }

  return data;
}

export async function getPublishedEntriesPaginated(input: {
  limit: number;
  offset: number;
  q?: string;
  mode?: "serial" | "all";
  tagIds?: string[];
}) {
  const { limit, offset, q, mode, tagIds } = input;

  const supabase = await createSupabaseServerClient();

  /* ---------------------------------------
     1. Base query (NO tag filtering here)
  ---------------------------------------- */
  let query = supabase
    .from("catalogue_entries")
    .select(
      `
      id,
      serial_number,
      name,
      description,
      image_url,
      updated_at,
      entry_tags (
        tag_id,
        tags (
          id,
          name,
          tag_groups (
            icon,
            name
          )
        )
      )
    `
    )
    .eq("status", "published")
    .order("updated_at", { ascending: false });

  /* ---------------------------------------
     2. Search (same as admin)
  ---------------------------------------- */
  if (q) {
    if (mode === "serial") {
      query = query.ilike("serial_number", `%${q}%`);
    } else {
      query = query.or(
        `serial_number.ilike.%${q}%,name.ilike.%${q}%,description.ilike.%${q}%`
      );
    }
  }

  /* ---------------------------------------
     3. Execute query
  ---------------------------------------- */
  const { data, error } = await query;
  if (error) throw error;

  let entries = data ?? [];

  /* ---------------------------------------
     4. Tag AND-filter (EXACT admin logic)
  ---------------------------------------- */
  if (tagIds && tagIds.length > 0) {
    entries = entries.filter((entry: any) => {
      const entryTagIds = entry.entry_tags?.map((et: any) => et.tag_id) ?? [];
      return tagIds.every((id) => entryTagIds.includes(id));
    });
  }

  /* ---------------------------------------
     5. Pagination AFTER filtering
  ---------------------------------------- */
  const sliced = entries.slice(offset, offset + limit);

  /* ---------------------------------------
     6. Normalize (same shape as admin)
  ---------------------------------------- */
  return sliced.map((entry: any) => ({
    id: entry.id,
    serial_number: entry.serial_number,
    name: entry.name,
    description: entry.description,
    image_url: entry.image_url,
    updated_at: entry.updated_at,
    tags:
      entry.entry_tags?.map((et: any) => ({
        id: et.tags.id,
        name: et.tags.name,
        group: {
          icon: et.tags.tag_groups.icon,
          name: et.tags.tag_groups.name,
        },
      })) ?? [],
  }));
}
