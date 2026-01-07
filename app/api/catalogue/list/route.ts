import { NextResponse } from "next/server";
import { getPublishedEntriesPaginated } from "@/lib/db/catalogue";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const limit = Number(searchParams.get("limit")) || 6;
    const offset = Number(searchParams.get("offset")) || 0;
    const q = searchParams.get("q") || undefined;
    const mode = (searchParams.get("mode") as "serial" | "all") || undefined;
    const tagIds = searchParams.get("tagIds")?.split(",");

    const entries = await getPublishedEntriesPaginated({
      limit,
      offset,
      q,
      mode,
      tagIds,
    });

    return NextResponse.json({
      entries,
      hasMore: entries.length === limit,
    });
  } catch (error) {
    console.error("Public catalogue fetch failed", error);

    return NextResponse.json(
      { error: "Failed to load catalogue" },
      { status: 500 }
    );
  }
}
