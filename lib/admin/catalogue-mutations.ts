type MutationName = "create" | "update" | "image" | "tags" | "publish";
const errors: Record<MutationName, string> = {
  create: "Draft creation failed",
  update: "Entry details could not be saved",
  image: "Image upload failed",
  tags: "Tags could not be saved",
  publish: "Entry could not be published",
};

/** A successful HTTP status alone is not a confirmed mutation if the API
 * returned malformed JSON. Check each endpoint's actual response contract. */
export async function requireCatalogueMutation(response: Response, action: MutationName, entryId?: string) {
  if (!response.ok) throw new Error(errors[action]);
  const result = await response.json().catch(() => null);
  if (!result || typeof result !== "object") throw new Error(errors[action]);
  const confirmed = action === "create" ? typeof result.draft?.id === "string" && result.draft.id.length > 0
    : action === "update" ? typeof result.entry?.id === "string" && (!entryId || result.entry.id === entryId)
    : action === "image" ? typeof result.imageUrl === "string" && result.imageUrl.length > 0
    : result.success === true;
  if (!confirmed) throw new Error(errors[action]);
  return result;
}

export function catalogueReturnUrl(entryId?: string | null) {
  return entryId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entryId)
    ? "/admin/inventory?recent=" + encodeURIComponent(entryId)
    : "/admin/inventory";
}
