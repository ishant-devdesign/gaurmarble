import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateMessageIds, type InboxAction } from "./inbox";
const columns="id,name,email,phone,message,created_at,status,deleted_at,quote_items,notification_status,notification_message_id,notification_mailbox_provider";
export async function mutateMessages(req: Request, action: InboxAction) {
  try {
    await requireAdmin();
    const body=await req.json();
    const ids=validateMessageIds(body.ids??[body.id]);
    if(!ids)return NextResponse.json({error:"Select between 1 and 100 valid inquiries."},{status:400});
    const supabase=await createSupabaseServerClient();
    let result;
    if(action==="permanent-delete"){
      // Permanent deletion only applies to entries already in the bin.
      result=await supabase.from("contact_messages").delete().in("id",ids).not("deleted_at","is",null).select("id");
    } else {
      const updates = action==="delete" ? {deleted_at:new Date().toISOString()}
        : action==="restore" ? {deleted_at:null,status:"read"}
        : {status:action==="mark-unread"?"new":action==="archive"?"archived":"read"};
      let query=supabase.from("contact_messages").update(updates).in("id",ids);
      query=action==="restore"?query.not("deleted_at","is",null):query.is("deleted_at",null);
      if(action==="mark-read")query=query.eq("status","new");
      if(action==="mark-unread")query=query.eq("status","read");
      if(action==="archive")query=query.neq("status","archived");
      if(action==="unarchive")query=query.eq("status","archived");
      result=await query.select(columns);
    }
    if(result.error)throw result.error;
    const {count}=await supabase.from("contact_messages").select("id",{count:"exact",head:true}).is("deleted_at",null).eq("status","new");
    return NextResponse.json({success:true,entries:action==="permanent-delete"?[]:result.data??[],ids:(result.data??[]).map(row=>row.id),unreadCount:count??undefined});
  } catch {
    return NextResponse.json({error:"Unable to update inquiries. Please retry."},{status:500});
  }
}
