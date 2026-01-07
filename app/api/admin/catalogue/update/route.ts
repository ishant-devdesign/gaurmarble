// app/api/admin/catalogue/update/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { updateEntryDetails } from "@/lib/db/catalogue";

export async function POST(request: Request) {
  try {
    // 1️⃣ Ensure admin
    await requireAdmin();

    // 2️⃣ Parse body
    const body = await request.json();
    const { entryId, serialNumber, name, description } = body || {};

    // 3️⃣ Validate required fields
    if (!entryId || !serialNumber || !name) {
      return NextResponse.json(
        { error: "entryId, serialNumber, and name are required" },
        { status: 400 }
      );
    }

    // 4️⃣ Update entry details
    const updatedEntry = await updateEntryDetails(entryId, {
      serialNumber,
      name,
      description: description ?? null,
    });

    // 5️⃣ Return updated entry
    return NextResponse.json({ entry: updatedEntry });
  } catch (error: any) {
    console.error("Update entry details failed", error);

    if (error?.message?.includes("Unauthorized")) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    return NextResponse.json(
      { error: "Failed to update entry" },
      { status: 500 }
    );
  }
}
