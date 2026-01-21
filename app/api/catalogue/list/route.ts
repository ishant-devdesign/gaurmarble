import { NextResponse } from "next/server";
import {
  getPublishedEntriesPaginated,
  getPublishedEntriesCount,
} from "@/lib/db/catalogue";
import { getTagIdsBySlugs } from "@/lib/db/tags";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const limit = Number(searchParams.get("limit")) || 6;
    const offset = Number(searchParams.get("offset")) || 0;
    const q = searchParams.get("q") || undefined;
    const mode = (searchParams.get("mode") as "serial" | "all") || undefined;

    const tagSlugs = searchParams.get("tags")?.split(",");
    const tagIds = tagSlugs ? await getTagIdsBySlugs(tagSlugs) : undefined;

    const total = await getPublishedEntriesCount({ q, mode, tagIds });

    const entries = await getPublishedEntriesPaginated({
      limit,
      offset,
      q,
      mode,
      tagIds,
    });

    return NextResponse.json({
      entries,
      total,
    });
  } catch (e) {
    console.error("Catalogue fetch failed", e);
    return NextResponse.json(
      { error: "Failed to load catalogue" },
      { status: 500 }
    );
  }
}
