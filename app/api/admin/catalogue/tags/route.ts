// app/api/admin/catalogue/tags/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { replaceEntryTags } from "@/lib/db/tags";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    // 1️⃣ Ensure admin
    await requireAdmin();

    // 2️⃣ Parse body
    const body = await request.json();
    const { entryId, tagIds } = body || {};

    // 3️⃣ Validate input
    if (!entryId || !Array.isArray(tagIds)) {
      return NextResponse.json(
        { error: "entryId and tagIds[] are required" },
        { status: 400 }
      );
    }

    // 4️⃣ Replace tags
    await replaceEntryTags(entryId, tagIds);

    // 5️⃣ Touch updated_at
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("catalogue_entries")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", entryId);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Saving tags failed", error);

    if (error?.message?.includes("Unauthorized")) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    return NextResponse.json({ error: "Failed to save tags" }, { status: 500 });
  }
}
