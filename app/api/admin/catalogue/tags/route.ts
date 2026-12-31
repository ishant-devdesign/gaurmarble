// app/api/admin/catalogue/tags/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { invalidTagIds, newlyMissingGroups } from "@/lib/admin/required-tags";
import { uuidPattern } from "@/lib/admin/inventory";
import { getAllTagGroupsWithTags, getTagIdsForEntry, replaceEntryTags } from "@/lib/db/tags";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    // 1️⃣ Ensure admin
    await requireAdmin();

    // 2️⃣ Parse body
    const body = await request.json();
    const { entryId, tagIds } = body || {};

    // 3️⃣ Validate input
    if (typeof entryId !== "string" || !uuidPattern.test(entryId) || !Array.isArray(tagIds) || tagIds.length > 100 || tagIds.some(id=>typeof id!=="string"||!uuidPattern.test(id))) {
      return NextResponse.json(
        { error: "entryId and tagIds[] are required" },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const {data:entry,error:entryError}=await supabase.from("catalogue_entries").select("status").eq("id",entryId).maybeSingle();
    if(entryError)throw entryError;
    if(!entry)return NextResponse.json({error:"Entry not found"},{status:404});
    const groups=await getAllTagGroupsWithTags();
    const unique=[...new Set<string>(tagIds)];
    if(invalidTagIds(groups,unique).length)return NextResponse.json({error:"One or more tags are unavailable. Refresh and try again."},{status:422});
    if(entry.status==="published"){
      const missing=newlyMissingGroups(groups,await getTagIdsForEntry(entryId),unique);
      if(missing.length)return NextResponse.json({error:`Required tags cannot be removed: ${missing.join(", ")}`},{status:422});
    }
    await replaceEntryTags(entryId, unique);
    // Touch updated_at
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
