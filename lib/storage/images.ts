// lib/storage/images.ts

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Upload a new image for an entry
 * Returns the public URL
 */
export async function uploadEntryImage(
  entryId: string,
  file: File
): Promise<string> {
  const supabase = await createSupabaseServerClient();

  const ext = file.name.split(".").pop() || "jpg";
  const filePath = `catalogue/${entryId}/${crypto.randomUUID()}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("catalogue-images")
    .upload(filePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = supabase.storage
    .from("catalogue-images")
    .getPublicUrl(filePath);

  return data.publicUrl;
}

/**
 * Replace entry image safely
 * - upload new
 * - update DB
 * - retain old object (possibly still referenced by a published guide)
 */
export async function replaceEntryImage(entryId: string, newFile: File) {
  const supabase = await createSupabaseServerClient();

  // 1️⃣ Fetch current image
  const { data: entry, error: fetchError } = await supabase
    .from("catalogue_entries")
    .select("image_url,catalogue_entry_gallery(photo_urls)")
    .eq("id", entryId)
    .single();

  if (fetchError) {
    throw fetchError;
  }

  const existingGallery=entry?.catalogue_entry_gallery;
  if (Array.isArray(existingGallery)?existingGallery.length>0:!!existingGallery) {
    throw new Error("Gallery editor refresh required");
  }

  // 2️⃣ Upload new image
  const newImageUrl = await uploadEntryImage(entryId, newFile);

  // 3️⃣ Update DB FIRST
  const { error: updateError } = await supabase
    .from("catalogue_entries")
    .update({
      image_url: newImageUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("id", entryId);

  if (updateError) {
    throw updateError;
  }

  // Retain old objects; removal from a gallery is a reference change, not a destructive storage operation.

  return newImageUrl;
}

/**
 * Delete image by public URL
 * Used when removing image
 */
export async function deleteImageByUrl(imageUrl: string) {
  const supabase = await createSupabaseServerClient();

  const path = extractPathFromPublicUrl(imageUrl);

  if (!path) return;

  await supabase.storage.from("catalogue-images").remove([path]);
}

/**
 * Convert public URL → storage path
 */
function extractPathFromPublicUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/");

    // .../storage/v1/object/public/catalogue-images/<path>
    const bucketIndex = parts.findIndex((p) => p === "catalogue-images");

    if (bucketIndex === -1) return null;

    return parts.slice(bucketIndex + 1).join("/");
  } catch {
    return null;
  }
}
