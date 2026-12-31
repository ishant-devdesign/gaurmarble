import { getVerifiedAdminContext } from "@/lib/supabase/auth";
import { inventoryPage, searchExpression } from "@/lib/admin/inventory";
import { guideResponse, guideError } from "@/lib/admin/guide-api";
import { isGuideImageUrl, isGuideUploadUrl } from "@/lib/admin/guide-validation";

/** Approved catalogue/uploaded media picker. No proxy or external fetch targets. */
export async function GET(req: Request) {
  try {
    const { supabase, service } = await getVerifiedAdminContext();
    const params = new URL(req.url).searchParams;
    const q = (params.get("q") ?? "").trim().slice(0, 120);
    const page = inventoryPage(params.get("page"), 1, 100000);
    const limit = 24;
    const origin = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    if (params.get("kind") === "uploaded") {
      const { data, error } = await service.storage.from("guide-images").list("guides", { limit: limit + 1, offset: (page - 1) * limit, sortBy: { column: "created_at", order: "desc" } });
      if (error) throw error;
      const rows = data ?? [];
      return guideResponse({ images: rows.slice(0, limit).flatMap(row => {
        if (!row.id || row.metadata?.mimetype !== "image/webp") return [];
        const src = service.storage.from("guide-images").getPublicUrl(`guides/${row.name}`).data.publicUrl;
        return isGuideUploadUrl(src, origin) ? [{ id: row.id, src, alt: "", label: "Uploaded guide photo" }] : [];
      }), hasMore: rows.length > limit, page });
    }
    let query = supabase.from("catalogue_entries").select("id,name,serial_number,image_url")
      .eq("status", "published").not("image_url", "is", null)
      .order("updated_at", { ascending: false }).order("id", { ascending: false })
      .range((page - 1) * limit, page * limit);
    if (q) query = query.or(searchExpression(q, ["name", "serial_number"]));
    const { data, error } = await query;
    if (error) throw error;
    const rows = data ?? [];
    return guideResponse({ images: rows.slice(0, limit).flatMap(row =>
      typeof row.image_url === "string" && isGuideImageUrl(row.image_url, origin) ?
        [{ id: row.id, label: row.name, serial: row.serial_number, src: row.image_url, alt: row.name }] : []), hasMore: rows.length > limit, page });
  } catch (error) {
    return guideError(error);
  }
}
