import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { inventoryPage, searchExpression, tagFilterAliases, uuidPattern } from "@/lib/admin/inventory";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const supabase = await createSupabaseServerClient();
    const { searchParams } = new URL(req.url);
    const limit = inventoryPage(searchParams.get("limit"),20,100);
    const paged = searchParams.has("page");
    const page = inventoryPage(searchParams.get("page"),1,100000);
    const tags = tagFilterAliases(searchParams.get("tagIds"));
    if (!tags) return NextResponse.json({error:"Invalid tag filters"},{status:400});
    const q = (searchParams.get("q") ?? "").trim().slice(0,200);
    const status = searchParams.get("status");
    const select = "id,serial_number,name,description,image_url,status,updated_at,entry_tags(tag_id,tags(id,name,tag_groups(icon)))" +
      tags.map(tag => `,${tag.alias}:entry_tags!inner(tag_id)`).join("");
    // One aliased inner embedding per selected tag, ANDed before count/range.
    // The unaliased entry_tags still returns all visible tags for card display.
    let query = supabase.from("catalogue_entries").select(select,{count:"exact"})
      .order("updated_at",{ascending:false}).order("id",{ascending:false});
    for (const tag of tags) query = query.eq(`${tag.alias}.tag_id`,tag.id);
    if (status === "draft" || status === "published") query = query.eq("status",status);
    if (q) query = searchParams.get("mode")==="serial"
      ? query.ilike("serial_number",`%${q}%`)
      : query.or(searchExpression(q,["serial_number","name","description"]));
    if (paged) query = query.range((page-1)*limit,page*limit-1);
    else {
      const time = searchParams.get("cursorUpdatedAt"), id = searchParams.get("cursorId");
      if (time && id && uuidPattern.test(id) && Number.isFinite(Date.parse(time))) {
        const iso = new Date(time).toISOString();
        query = query.or(`updated_at.lt.${iso},and(updated_at.eq.${iso},id.lt.${id})`);
      }
      query = query.limit(limit+1);
    }
    const {data,error,count} = await query;
    if (error) throw error;
    const rows = data ?? [];
    const entries = rows.slice(0,limit).map((e:any) => ({
      id:e.id,serial_number:e.serial_number,name:e.name,description:e.description,image_url:e.image_url,status:e.status,updated_at:e.updated_at,
      tags:(e.entry_tags ?? []).filter((et:any)=>et.tags?.tag_groups).map((et:any)=>({id:et.tags.id,name:et.tags.name,group:{icon:et.tags.tag_groups.icon}})),
    }));
    return NextResponse.json(paged ? {entries,totalCount:count??0} : {entries,hasMore:rows.length>limit});
  } catch {
    return NextResponse.json({error:"Failed to load catalogue"},{status:500});
  }
}
