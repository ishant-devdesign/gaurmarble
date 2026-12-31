import { NextResponse } from "next/server";
import { AdminAuthError } from "@/lib/supabase/auth";
import { GUIDE_LIMITS, GuideValidationError } from "@/lib/admin/guide-validation";

export const guideNoStore = { "Cache-Control": "private, no-store" };
export function guideResponse(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: guideNoStore });
}
export function guideError(error: unknown) {
  if (error instanceof AdminAuthError) return guideResponse({ error: error.message }, error.status);
  if (error instanceof GuideValidationError) return guideResponse({ error: error.message }, 400);
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  if (code === "23505") return guideResponse({ error: "That URL slug is already used by another guide." }, 409);
  if (code === "42501") return guideResponse({ error: "Session ended or access not authorized." }, 403);
  if (code === "22023" || code === "23514") return guideResponse({ error: "The guide did not meet the storage rules. Previously published URLs cannot change." }, 400);
  if (code === "42P01" || code === "PGRST202" || code === "PGRST205") {
    return guideResponse({ error: "The guide editor is not enabled yet. Apply the reviewed database migrations before editing guides." }, 503);
  }
  return guideResponse({ error: "Guide management is temporarily unavailable." }, 503);
}
export async function readGuideBody(req: Request): Promise<Record<string, unknown>> {
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  if ((site && site !== "same-origin" && site !== "none") ||
      (origin && origin !== new URL(req.url).origin)) {
    throw new AdminAuthError(403, "Cross-origin guide edits are not allowed.");
  }
  if (req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    throw new GuideValidationError("Expected a JSON document.");
  const limit = GUIDE_LIMITS.bytes + 4096;
  const length = Number(req.headers.get("content-length"));
  if (Number.isFinite(length) && length > limit) throw new GuideValidationError("Guide is too large.");
  if (!req.body) throw new GuideValidationError("A document is required.");
  const reader = req.body.getReader();
  let total = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let raw = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new GuideValidationError("Guide is too large.");
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Not an object");
    return parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof GuideValidationError) throw error;
    throw new GuideValidationError("Invalid JSON document.");
  } finally { reader.releaseLock(); }
}
