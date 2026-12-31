// Anonymous reader only. The published condition is enforced independently of RLS.
import { createClient } from "@supabase/supabase-js";
import { galleryBase,galleryUrls } from "@/lib/catalogue/gallery";
import { stoneIdPattern, type PublicStone } from "@/lib/catalogue/public-stone";

function reader() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
const fields = "id,serial_number,name,description,image_url,updated_at,entry_tags(tags(id,name,tag_groups(name,icon)))" as const;

type TagRow = { id: string; name: string; tag_groups: unknown };
type StoneRow = Omit<PublicStone,"tags"> & { entry_tags?: unknown;catalogue_entry_gallery?:unknown };
function flatten(row: StoneRow): PublicStone {
  const tags: PublicStone["tags"] = [];
  if (Array.isArray(row.entry_tags)) for (const entry of row.entry_tags) {
    const tag: TagRow | undefined = Array.isArray(entry.tags) ? entry.tags[0] : entry.tags;
    const group = Array.isArray(tag?.tag_groups) ? tag.tag_groups[0] : tag?.tag_groups;
    if (tag && group && typeof group.name === "string" && typeof group.icon === "string") tags.push({ id:tag.id,name:tag.name,group:{name:group.name,icon:group.icon} });
  }
  return {id:row.id,serial_number:row.serial_number,name:row.name,description:row.description,image_url:row.image_url,updated_at:row.updated_at,photo_urls:galleryUrls(row.image_url,galleryBase(row).urls),tags};
}
export async function getPublishedStone(id: string): Promise<PublicStone | null> {
  if (!stoneIdPattern.test(id)) return null;
  const {data,error} = await reader().from("catalogue_entries").select(fields+",catalogue_entry_gallery(photo_urls)").eq("status","published").eq("id",id).maybeSingle();
  if (error) throw new Error("Stone catalogue temporarily unavailable");
  return data ? flatten(data as unknown as StoneRow) : null;
}
export async function getPublishedStonePage(limit = 6, offset = 0) {
  const {data,error,count} = await reader().from("catalogue_entries").select(fields,{count:"exact"}).eq("status","published").order("updated_at",{ascending:false}).order("id").range(offset,offset+limit-1);
  if (error) throw new Error("Stone catalogue temporarily unavailable");
  return { entries:(data??[]).map(row=>flatten(row as unknown as StoneRow)), total:count??0 };
}
export async function getPublishedStoneSitemap() {
  const all: {id:string;updated_at:string|null}[] = [];
  // Stable ordering and bounded pages avoid Supabase's default row limit.
  for (let offset=0;;offset+=500) {
    const {data,error}=await reader().from("catalogue_entries").select("id,updated_at").eq("status","published").order("id").range(offset,offset+499);
    if(error) throw new Error("Stone sitemap temporarily unavailable");
    const rows=data??[];
    all.push(...rows.filter(row=>stoneIdPattern.test(row.id)));
    if(rows.length<500) return all;
  }
}
