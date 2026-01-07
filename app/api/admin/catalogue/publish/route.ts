// app/api/admin/catalogue/publish/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    // 1️⃣ Ensure admin
    await requireAdmin();

    // 2️⃣ Parse body
    const { entryId } = await request.json();

    if (!entryId) {
      return NextResponse.json(
        { error: "entryId is required" },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();

    // 3️⃣ Publish entry
    const { error } = await supabase
      .from("catalogue_entries")
      .update({
        status: "published",
        updated_at: new Date().toISOString(),
      })
      .eq("id", entryId);

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Publish entry failed", error);

    if (error?.message?.includes("Unauthorized")) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    return NextResponse.json(
      { error: "Failed to publish entry" },
      { status: 500 }
    );
  }
}
