import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { seedGuides } from "./seed";
import type { Guide, GuideSummary } from "./types";

// Index/sitemap/related cards must never download every guide's full article body.
const summaryFields = "id,title,slug,excerpt,category,cover,published_at,updated_at";
const detailFields = "id,title,slug,excerpt,category,cover,published_at,updated_at,blocks,sources,related_slugs";
const DB_TIMEOUT_MS = 8000;
type SummaryRow = { id:string; title:string; slug:string; excerpt:string; category:string; cover:Guide["cover"]|null; published_at:string|null; updated_at:string|null };
type GuideRow = SummaryRow & { blocks: Guide["blocks"]; sources: Guide["sources"]; related_slugs:string[] };
function fromSummary(row:SummaryRow):GuideSummary{
  return {id:row.id,title:row.title,slug:row.slug,excerpt:row.excerpt,category:row.category,cover:row.cover??undefined,publishedAt:row.published_at,updatedAt:row.updated_at};
}
function fromRow(row: GuideRow): Guide {
  return {...fromSummary(row),blocks:row.blocks,sources:row.sources,relatedSlugs:row.related_slugs};
}
function client(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return null;
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store",signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(DB_TIMEOUT_MS)]):AbortSignal.timeout(DB_TIMEOUT_MS)})}});
}
const missing=(error:{code?:string}|null)=>error?.code==="42P01"||error?.code==="PGRST205";
const validSlug=(slug:string)=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&slug.length<=160;
// Strictly anonymous projection: neither an admin cookie nor service key can reveal drafts.
// Fallback only when the relation has not yet been deployed; an empty result is authoritative.
export const getPublishedGuides=cache(async():Promise<GuideSummary[]>=>{
 const db=client();if(!db)return [];
 const {data,error}=await db.from("guides").select(summaryFields).eq("status","published").order("published_at",{ascending:false,nullsFirst:false}).order("slug",{ascending:true});
 if(missing(error))return seedGuides;
 if(error)throw Error("Stone guides are temporarily unavailable");
 return (data as SummaryRow[]|null??[]).map(fromSummary);
});
export const getPublishedGuide=cache(async(slug:string):Promise<Guide|undefined>=>{
 if(!validSlug(slug))return undefined;
 const db=client();if(!db)return undefined;
 const {data,error}=await db.from("guides").select(detailFields).eq("status","published").eq("slug",slug).limit(1);
 if(missing(error))return seedGuides.find(guide=>guide.slug===slug);
 if(error)throw Error("Stone guide is temporarily unavailable");
 const row=(data as GuideRow[]|null??[]).find(guide=>guide.slug===slug);
 return row?fromRow(row):undefined;
});
export const getRelatedPublishedGuides=cache(async(slugs:string[]):Promise<GuideSummary[]>=>{
 const valid=[...new Set(slugs.filter(validSlug))].slice(0,20);
 if(!valid.length)return [];
 const db=client();if(!db)return [];
 const {data,error}=await db.from("guides").select(summaryFields).eq("status","published").in("slug",valid);
 if(missing(error))return seedGuides.filter(guide=>valid.includes(guide.slug));
 if(error)throw Error("Related guides are temporarily unavailable");
 return (data as SummaryRow[]|null??[]).filter(row=>valid.includes(row.slug)).map(fromSummary);
});
export const guidePath=(slug:string)=>"/guides/"+encodeURIComponent(slug);
