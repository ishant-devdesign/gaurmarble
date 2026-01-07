// app/api/admin/catalogue/draft/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createDraftEntry } from "@/lib/db/catalogue";

export async function POST(request: Request) {
  try {
    // 1️⃣ Ensure the user is an admin
    await requireAdmin();

    // 2️⃣ Parse request body
    const body = await request.json();
    const { serialNumber, name, description } = body || {};

    // 3️⃣ Validate required fields
    if (!serialNumber || !name) {
      return NextResponse.json(
        { error: "Serial number and name are required" },
        { status: 400 }
      );
    }

    // 4️⃣ Create draft entry
    const draft = await createDraftEntry({
      serialNumber,
      name,
      description: description ?? null,
    });

    // 5️⃣ Return draft entry
    return NextResponse.json({ draft });
  } catch (error: any) {
    console.error("Draft creation failed", error);

    // Explicit auth failure
    if (error?.message?.includes("Unauthorized")) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    return NextResponse.json(
      { error: "Failed to create draft" },
      { status: 500 }
    );
  }
}
