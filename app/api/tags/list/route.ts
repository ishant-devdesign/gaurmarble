// app/api/tags/list/route.ts

import { NextResponse } from "next/server";
import { getAllTagGroupsWithTags } from "@/lib/db/tags";

export async function GET() {
  try {
    const groups = await getAllTagGroupsWithTags();

    return NextResponse.json({
      groups,
    });
  } catch (error) {
    console.error("Failed to fetch tag groups", error);

    return NextResponse.json({ error: "Failed to load tags" }, { status: 500 });
  }
}
