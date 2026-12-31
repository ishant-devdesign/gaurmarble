import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { AdminAuthError, getVerifiedAdminContext } from "@/lib/supabase/auth";
import { assertGuideMediaRequest, GuideMediaError, normalizeGuideImage, readGuideMediaBody } from "@/lib/guides/media";

export const runtime = "nodejs";
function reply(body: object, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  try {
    const mime = assertGuideMediaRequest(request);
    await getVerifiedAdminContext(); // validate before reading/decoding the photo
    const input = await readGuideMediaBody(request);
    const normalized = await normalizeGuideImage(input, mime);
    // Recheck immediately before privileged write in case the session ended during image processing.
    const { service } = await getVerifiedAdminContext();
    const path = "guides/" + randomUUID() + ".webp";
    const bucket = service.storage.from("guide-images");
    const { error } = await bucket.upload(path, normalized, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
    if (error) return reply({ error: "Could not store this guide image. Try again later." }, 503);
    const { data } = bucket.getPublicUrl(path);
    return reply({ src: data.publicUrl }, 201);
  } catch (error) {
    if (error instanceof GuideMediaError || error instanceof AdminAuthError) return reply({ error: error.message }, error.status);
    return reply({ error: "Image upload is temporarily unavailable." }, 503);
  }
}
