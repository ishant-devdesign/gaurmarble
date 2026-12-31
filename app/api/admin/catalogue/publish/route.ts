import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAllTagGroupsWithTags, getTagIdsForEntry } from "@/lib/db/tags";
import { missingRequiredGroups } from "@/lib/admin/required-tags";
import { uuidPattern } from "@/lib/admin/inventory";

export async function POST(request:Request) {
 try {
  await requireAdmin();
  const {entryId,reviewedRequiredTags}=await request.json();
  if(typeof entryId!=="string"||!uuidPattern.test(entryId))return NextResponse.json({error:"Valid entryId is required"},{status:400});
  const supabase=await createSupabaseServerClient();
  const {data:entry,error}=await supabase.from("catalogue_entries").select("id,status,name,serial_number,image_url").eq("id",entryId).maybeSingle();
  if(error)throw error;
  if(!entry)return NextResponse.json({error:"Entry not found"},{status:404});
  // Existing published legacy records may retain missing tags on unrelated editing.
  // Every new draft-to-published transition must satisfy the full requirements.
  if(entry.status!=="published"){
    if(reviewedRequiredTags!==true)return NextResponse.json({error:"Review and confirm the required tags before publishing"},{status:422});
    if(!entry.name?.trim()||!entry.serial_number?.trim()||!entry.image_url)return NextResponse.json({error:"Name, serial and photo are required"},{status:422});
    const missing=missingRequiredGroups(await getAllTagGroupsWithTags(),await getTagIdsForEntry(entryId));
    if(missing.length)return NextResponse.json({error:`Required tags missing: ${missing.join(", ")}`},{status:422});
  }
  const {error:updateError}=await supabase.from("catalogue_entries").update({status:"published",updated_at:new Date().toISOString()}).eq("id",entryId);
  if(updateError)throw updateError;
  return NextResponse.json({success:true});
 }catch{return NextResponse.json({error:"Failed to publish entry"},{status:500});}
}
