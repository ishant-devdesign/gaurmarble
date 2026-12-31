// app/api/admin/catalogue/image/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { uuidPattern } from "@/lib/admin/inventory";
import { replaceEntryImage } from "@/lib/storage/images";

export async function POST(request: Request) {
  try {
    // 1️⃣ Ensure admin
    await requireAdmin();

    // 2️⃣ Parse multipart form data
    const formData = await request.formData();
    const entryId = formData.get("entryId");
    const file = formData.get("image");

    // 3️⃣ Validate inputs
    if (!entryId || typeof entryId !== "string" || !uuidPattern.test(entryId)) {
      return NextResponse.json(
        { error: "entryId is required" },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required" },
        { status: 400 }
      );
    }

    // 4️⃣ Upload / replace image
    const imageUrl = await replaceEntryImage(entryId, file);

    // 5️⃣ Return new image URL
    return NextResponse.json({ imageUrl });
  } catch (error: any) {
    console.error("Image upload failed", error);

    if(error?.message==="Gallery editor refresh required")return NextResponse.json({error:"Refresh the editor to edit this stone gallery"},{status:409});
    if (error?.message?.includes("Unauthorized")) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    return NextResponse.json(
      { error: "Failed to upload image" },
      { status: 500 }
    );
  }
}
