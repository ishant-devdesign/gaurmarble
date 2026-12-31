import { createSupabaseServerClient } from "@/lib/supabase/server";

/* ======================================================
   CREATE / UPDATE (unchanged)
====================================================== */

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

  if (error) throw error;
  return data;
}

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

  if (error) throw error;
  return data;
}

export async function getEntryById(entryId: string) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("catalogue_entries")
    .select("*")
    .eq("id", entryId)
    .single();

  if (error) throw error;
  return data;
}

/* ======================================================
   COUNT (used by public catalogue)
====================================================== */

export async function getPublishedEntriesCount(input: {
  q?: string;
  mode?: "serial" | "all";
  tagIds?: string[];
}) {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("catalogue_entries")
    .select(
      `
      id,
      entry_tags ( tag_id )
    `,
      { count: "exact" }
    )
    .eq("status", "published");

  if (input.q) {
    if (input.mode === "serial") {
      query = query.ilike("serial_number", `%${input.q}%`);
    } else {
      query = query.or(
        `serial_number.ilike.%${input.q}%,name.ilike.%${input.q}%,description.ilike.%${input.q}%`
      );
    }
  }

  const { data, error } = await query;
  if (error) throw error;

  let rows = data ?? [];

  if (input.tagIds?.length) {
    rows = rows.filter((row: any) => {
      const ids = row.entry_tags?.map((t: any) => t.tag_id) ?? [];
      return input.tagIds!.every((id) => ids.includes(id));
    });
  }

  return rows.length;
}

/* ======================================================
   OFFSET PAGINATION (FINAL, CORRECT)
====================================================== */

export async function getPublishedEntriesPaginated(input: {
  limit: number;
  offset: number;
  q?: string;
  mode?: "serial" | "all";
  tagIds?: string[];
}) {
  const supabase = await createSupabaseServerClient();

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
    .order("updated_at", { ascending: false }).order("id", { ascending: true });

  if (input.q) {
    if (input.mode === "serial") {
      query = query.ilike("serial_number", `%${input.q}%`);
    } else {
      query = query.or(
        `serial_number.ilike.%${input.q}%,name.ilike.%${input.q}%,description.ilike.%${input.q}%`
      );
    }
  }

  const { data, error } = await query;
  if (error) throw error;

  let entries = data ?? [];

  // AND-tag filter (same as admin)
  if (input.tagIds?.length) {
    entries = entries.filter((entry: any) => {
      const ids = entry.entry_tags?.map((t: any) => t.tag_id) ?? [];
      return input.tagIds!.every((id) => ids.includes(id));
    });
  }

  // OFFSET SLICE (this is the key fix)
  const sliced = entries.slice(input.offset, input.offset + input.limit);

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
