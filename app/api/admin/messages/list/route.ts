// app/api/admin/messages/list/route.ts
import { inboxViews, type InboxView } from "@/lib/admin/inbox";
import { searchExpression, uuidPattern } from "@/lib/admin/inventory";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const supabase = await createSupabaseServerClient();

    const { searchParams } = new URL(req.url);
    const requestedLimit = Number(searchParams.get("limit") ?? 20);
    const limit = Number.isFinite(requestedLimit) ? Math.min(100, Math.max(1, Math.floor(requestedLimit))) : 20;

    // cursor (composite)
    const cursorCreatedAt = searchParams.get("cursorCreatedAt");
    const cursorId = searchParams.get("cursorId");

    const view = (searchParams.get("view") ?? "inbox") as InboxView;
    if (!inboxViews.includes(view)) return NextResponse.json({ error: "Invalid folder" }, { status: 400 });

    const q = (searchParams.get("q")?.trim() ?? "").slice(0,200);

    // base select
    let query = supabase
      .from("contact_messages")
      .select(
        `
        id,
        name,
        email,
        phone,
        message,
        created_at,
        status,
        deleted_at,
        quote_items,
        notification_status,
        notification_message_id,
        notification_mailbox_provider
      `
      )
      // stable ordering
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit + 1);

    // composite cursor condition
    if (cursorCreatedAt && cursorId && uuidPattern.test(cursorId) && Number.isFinite(Date.parse(cursorCreatedAt))) {
      const iso = new Date(cursorCreatedAt).toISOString();
      // created_at is the primary time cursor
      query = query.or(
        `created_at.lt.${iso},and(created_at.eq.${iso},id.lt.${cursorId})`
      );
    }

    // search
    if (q) {
      // search name/email/message
      query = query.or(
        searchExpression(q,["name","email","message"])
      );
    }

    // view filters
    if (view === "inbox") {
      // inbox: not archived, not deleted
      query = query.is("deleted_at", null).neq("status", "archived");
    } else if (view === "unread") {
      query = query.is("deleted_at", null).eq("status", "new");
    } else if (view === "archived") {
      query = query.is("deleted_at", null).eq("status", "archived");
    } else if (view === "bin") {
      // deleted messages
      // supabase: use .not? -> use .not('deleted_at','is', null) — safe fallback:
      query = query.not("deleted_at", "is", null);
    }

    const { data, error } = await query;
    if (error) throw error;

    const raw = data ?? [];
    const hasMore = raw.length > limit;
    const sliced = raw.slice(0, limit);

    // compute unreadCount separately (only non-deleted)
    const {
      data: unreadData,
      error: unreadError,
      count,
    } = await supabase
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .is("deleted_at", null)
      .eq("status", "new");

    if (unreadError) {
      // not fatal — but log
      console.error("Failed to get unread count", unreadError);
    }

    return NextResponse.json({
      entries: sliced.map((e: any) => ({
        id: e.id,
        name: e.name,
        email: e.email,
        phone: e.phone,
        message: e.message,
        created_at: e.created_at,
        status: e.status,
        deleted_at: e.deleted_at,
        quote_items: e.quote_items,
        notification_status: e.notification_status,
        notification_message_id: e.notification_message_id,
        notification_mailbox_provider: e.notification_mailbox_provider,
      })),
      hasMore,
      unreadCount: (count ?? 0) as number,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Failed to load messages" },
      { status: 500 }
    );
  }
}
