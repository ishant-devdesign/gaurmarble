import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { seedGuides } from "./seed";
import type { Guide } from "./types";

const fields = "id,title,slug,excerpt,category,blocks,cover,sources,related_slugs,published_at,updated_at";
type GuideRow = { id: string; title: string; slug: string; excerpt: string; category: string; blocks: Guide["blocks"]; cover: Guide["cover"] | null; sources: Guide["sources"]; related_slugs: string[]; published_at: string|null; updated_at: string|null };
function fromRow(row: GuideRow): Guide {
  return { id: row.id, title: row.title, slug: row.slug, excerpt: row.excerpt, category: row.category, blocks: row.blocks, cover: row.cover ?? undefined, sources: row.sources, relatedSlugs: row.related_slugs, publishedAt: row.published_at, updatedAt: row.updated_at };
}

// Strictly anonymous projection: neither an admin cookie nor service key can reveal drafts.
// Fallback only when the relation has not yet been deployed; a successful empty result is authoritative.
export const getPublishedGuides = cache(async (): Promise<Guide[]> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) } });
  const { data, error } = await client.from("guides").select(fields).eq("status", "published").order("published_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: true });
  if (error?.code === "42P01" || error?.code === "PGRST205") return seedGuides;
  if (error) throw new Error("Stone guides are temporarily unavailable");
  return (data as GuideRow[] | null ?? []).map(fromRow);
});
export const getPublishedGuide = cache(async (slug: string) => (await getPublishedGuides()).find((guide) => guide.slug === slug));
export const guidePath = (slug: string) => "/guides/" + encodeURIComponent(slug);
