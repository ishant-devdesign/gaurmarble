import { revalidatePath } from "next/cache";
import { getVerifiedAdminContext } from "@/lib/supabase/auth";
import { inventoryPage, searchExpression, uuidPattern } from "@/lib/admin/inventory";
import { guideResponse, guideError, readGuideBody } from "@/lib/admin/guide-api";
import { GuideValidationError, validateGuideDocument, guideMediaUrls, guideVideoUrls, isGuideUploadUrl } from "@/lib/admin/guide-validation";

const SUMMARY_FIELDS = "id,slug,title,excerpt,category,status,published_at,updated_at";
const FIELDS = "id,slug,title,excerpt,category,status,published_at,updated_at,blocks,cover,sources,related_slugs";

export async function GET(req: Request) {
  try {
    const { supabase } = await getVerifiedAdminContext();
    const params = new URL(req.url).searchParams;
    const id = params.get("id");
    if (id !== null) {
      if (!uuidPattern.test(id)) return guideResponse({ error: "Invalid guide." }, 400);
      const { data, error } = await supabase.from("guides").select(FIELDS).eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? guideResponse({ guide: data }) : guideResponse({ error: "Guide not found." }, 404);
    }
    const page = inventoryPage(params.get("page"), 1, 100000);
    const limit = 20;
    const q = (params.get("q") ?? "").trim().slice(0, 120);
    const status = params.get("status");
    if (status !== null && status !== "draft" && status !== "published") return guideResponse({ error: "Invalid status." }, 400);
    let query = supabase.from("guides").select(SUMMARY_FIELDS)
      .order("updated_at", { ascending: false }).order("id", { ascending: false })
      .range((page - 1) * limit, page * limit);
    if (q) query = query.or(searchExpression(q, ["title", "slug", "category"]));
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw error;
    return guideResponse({ guides: (data ?? []).slice(0, limit), hasMore: (data ?? []).length > limit, page });
  } catch (error) {
    return guideError(error);
  }
}

export async function POST(req: Request) {
  try {
    // Verified signed identity, not caller-supplied email/session identifiers.
    const { service, supabase, sessionId, user } = await getVerifiedAdminContext();
    const body = await readGuideBody(req);
    const id = body.id ?? null;
    const revision = body.expectedUpdatedAt ?? null;
    if (id !== null && (typeof id !== "string" || !uuidPattern.test(id))) throw new GuideValidationError("Invalid guide.");
    if ((id === null && revision !== null) ||
        (id !== null && (typeof revision !== "string" || revision.length > 80 || !Number.isFinite(Date.parse(revision))))) {
      throw new GuideValidationError("Invalid guide revision.");
    }
    if (body.action !== "save" && body.action !== "unpublish") throw new GuideValidationError("Invalid action.");
    let document: unknown;
    if (body.action === "unpublish") {
      // Remove the saved public guide even if its former catalogue photo was
      // deleted. Never silently publish or save any unsaved local edits.
      if (typeof id !== "string") throw new GuideValidationError("Choose a saved guide first.");
      const { data, error } = await supabase.from("guides").select(FIELDS).eq("id", id).eq("updated_at", revision as string).eq("status", "published").maybeSingle();
      if (error) throw error;
      if (!data) return guideResponse({ error: "This guide has changed or is already a draft. Reopen it to get the latest version." }, 409);
      document = { title: data.title, slug: data.slug, excerpt: data.excerpt, category: data.category, blocks: data.blocks,
        cover: data.cover, sources: data.sources, relatedSlugs: data.related_slugs, status: "draft" };
    } else {
      const clean = validateGuideDocument(body.document, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
      // Catalogue references must exactly match published catalogue entries;
      // uploaded references must identify an existing normalized owned object.
      // Never fetch the editor's URL or permit external images.
      const origin = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
      const allImages = guideMediaUrls(clean);
      const imageUrls = allImages.filter(url => !isGuideUploadUrl(url, origin));
      for (let start = 0; start < imageUrls.length; start += 8) {
        const batch = imageUrls.slice(start, start + 8);
        const { data, error } = await supabase.from("catalogue_entries").select("image_url")
          .eq("status", "published").in("image_url", batch).limit(200);
        if (error) throw error;
        const known = new Set((data ?? []).map(row => row.image_url));
        if (batch.some(url => !known.has(url))) {
          throw new GuideValidationError("A selected catalogue image is no longer published. Choose a current image before saving.");
        }
      }
      for (const src of allImages.filter(url => isGuideUploadUrl(url, origin))) {
        const filename = new URL(src).pathname.split("/").at(-1)!;
        const { data, error } = await service.storage.from("guide-images").list("guides", { search: filename, limit: 100 });
        if (error) throw error;
        if (!data?.some(item => item.name === filename && item.id && item.metadata?.mimetype === "image/webp")) {
          throw new GuideValidationError("An uploaded article image no longer exists. Choose or upload a current image.");
        }
      }
      // Videos are never fetched from user-entered destinations. The URL has
      // already passed exact owned-origin/prefix/extension checks. Verify the
      // named object in the current public bucket using the admin RLS policy.
      for (const src of guideVideoUrls(clean)) {
        const objectPath = new URL(src).pathname.split("/storage/v1/object/public/catalogue-images/")[1];
        const slash = objectPath.lastIndexOf("/");
        const folder = objectPath.slice(0, slash), filename = objectPath.slice(slash + 1);
        const { data, error } = await supabase.storage.from("catalogue-images").list(folder, { search: filename, limit: 100 });
        if (error) throw error;
        const object = data?.find(item => item.name === filename && item.id);
        const mime = object?.metadata?.mimetype;
        if (!object || (mime !== "video/mp4" && mime !== "video/webm") ||
          (mime === "video/mp4" && !filename.toLowerCase().endsWith(".mp4")) ||
          (mime === "video/webm" && !filename.toLowerCase().endsWith(".webm"))) {
          throw new GuideValidationError("The selected video is not an approved MP4 or WebM file in catalogue storage.");
        }
      }
      document = clean;
    }
    const { data, error } = await service.rpc("gaur_save_guide", {
      p_session_id: sessionId, p_user_id: user.id, p_email: user.email,
      p_id: id, p_expected_updated_at: revision, p_document: document,
    });
    if (error) throw error;
    if (!data) return guideResponse({ error: "This guide has changed in another tab. Reopen it to get the latest version." }, 409);
    // Do not claim success for an unconfirmed mutation response.
    if (typeof data.id !== "string" || typeof data.updated_at !== "string") {
      return guideResponse({ error: "The save could not be confirmed. Reopen the guide list before trying again." }, 503);
    }
    try {
      revalidatePath("/guides");
      revalidatePath(`/guides/${data.slug}`);
      revalidatePath("/sitemap.xml");
    } catch { /* public reads are no-store; mutation is already confirmed */ }
    return guideResponse({ guide: data });
  } catch (error) {
    return guideError(error);
  }
}
