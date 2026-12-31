// app/admin/messages/MessagesClient.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { AnimatePresence, motion } from "framer-motion";
import {
  Inbox,
  Archive,
  Trash2,
  Mail,
  Search,
  MailOpen,
  X,
  Phone,
  ArchiveRestore,
} from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAlert } from "@/components/ui/AlertProvider";
import Tooltip from "@/components/ui/Tooltip";
import AnimatedCheckbox from "@/components/ui/AnimatedCheckbox";
import { MessageRowSkeleton } from "@/components/admin/messages/MessageRowSkeleton";
import Scrollbar from "@/components/ui/Scrollbar";
import { createSupabaseClient } from "@/lib/supabase/client";
import type { QuoteItem } from "@/lib/inquiry/validation";
import { useNow } from "@/components/hooks/useNow";

type Message = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  message: string;
  created_at: string;
  status: "new" | "read" | "archived";
  deleted_at?: string | null;
  quote_items?: QuoteItem[] | null;
  notification_status?: string | null;
};

type View = "inbox" | "unread" | "archived" | "bin";

const PAGE_SIZE = 20;

export default function MessagesClient() {
  const showAlert = useAlert();

  const [view, setView] = useState<View>("inbox");
  const [search, setSearch] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement | null>(null);
  const didInitialFetchRef = useRef(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // paging cursor
  const lastCursorRef = useRef<{ created_at: string; id: string } | null>(null);

  // confirm dialogs: extended with more actions
  const [confirm, setConfirm] = useState<{
    open: boolean;
    action?:
      | "delete"
      | "archive"
      | "permanent-delete"
      | "mark-read"
      | "mark-unread"
      | "unarchive"
      | "restore";
    ids?: string[];
    title?: string;
    description?: string;
  }>({ open: false });

  const searchLower = search.toLowerCase();

  // dedupe senders by email and limit results
  const searchResults = useMemo(() => {
    if (!searchLower) return null;

    const senderMap = new Map<string, Message>();

    messages.forEach((m) => {
      if (
        m.email.toLowerCase().includes(searchLower) ||
        m.name.toLowerCase().includes(searchLower)
      ) {
        if (!senderMap.has(m.email)) {
          senderMap.set(m.email, m);
        }
      }
    });

    const senderMatches = Array.from(senderMap.values()).slice(0, 5);

    const messageMatches = messages
      .filter((m) => m.message.toLowerCase().includes(searchLower))
      .slice(0, 5);

    return {
      senders: senderMatches,
      messages: messageMatches,
    };
  }, [searchLower, messages]);

  const [isMobile, setIsMobile] = useState(false);

  function matchesCurrentView(m: Message) {
    if (view === "inbox")
      return m.deleted_at == null && m.status !== "archived";
    if (view === "unread") return m.status === "new" && m.deleted_at == null;
    if (view === "archived")
      return m.status === "archived" && m.deleted_at == null;
    if (view === "bin") return m.deleted_at != null;
    return true;
  }

  function handleRealtimeEvent(payload: any) {
    if (!didInitialFetchRef.current) return;

    const { eventType, new: newRow, old } = payload;

    setMessages((prev) => {
      if (eventType === "INSERT") {
        if (!matchesCurrentView(newRow)) return prev;

        // avoid duplicates
        if (prev.some((m) => m.id === newRow.id)) return prev;

        return [newRow, ...prev];
      }

      if (eventType === "UPDATE") {
        return prev
          .map((m) => (m.id === newRow.id ? { ...m, ...newRow } : m))
          .filter(matchesCurrentView);
      }

      if (eventType === "DELETE") {
        return prev.filter((m) => m.id !== old.id);
      }

      return prev;
    });

    // unread count sync (same as before)
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    handler();
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  useEffect(() => {
    const supabase = createSupabaseClient();

    const channel = supabase
      .channel("contact_messages_realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "contact_messages",
        },
        (payload) => {
          handleRealtimeEvent(payload);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // reset and fetch on view/search change
  useEffect(() => {
    resetAndFetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, search]);

  function resetAndFetch() {
    didInitialFetchRef.current = false;
    setMessages([]);
    lastCursorRef.current = null;
    setHasMore(false);
    setSelectedIds({});
    fetchPage(true);
  }

  useEffect(() => {
    if (!selectedId) return;

    const stillExists = messages.some(
      (m) => m.id === selectedId && matchesCurrentView(m)
    );

    if (!stillExists) {
      setSelectedId(null);
      document.body.style.overflow = "";
    }
  }, [messages, view, selectedId]);

  async function fetchPage(isInitial = false) {
    if (loading) return;
    setLoading(true);

    try {
      const params = new URLSearchParams();
      params.set("limit", String(PAGE_SIZE));
      params.set("view", view);
      if (search.trim()) params.set("q", search.trim());

      if (!isInitial && lastCursorRef.current) {
        params.set("cursorCreatedAt", lastCursorRef.current.created_at);
        params.set("cursorId", lastCursorRef.current.id);
      }

      const res = await fetch(`/api/admin/messages/list?${params.toString()}`);
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error || "Failed to load messages");
      }

      const newEntries: Message[] = json.entries ?? [];
      setUnreadCount(json.unreadCount ?? 0);

      setMessages((prev) => {
        if (isInitial) {
          didInitialFetchRef.current = true;

          // Merge, don’t replace
          const map = new Map<string, Message>();
          [...newEntries, ...prev].forEach((m) => map.set(m.id, m));
          return Array.from(map.values());
        }

        return [...prev, ...newEntries];
      });

      setHasMore(json.hasMore ?? false);

      if (newEntries.length > 0) {
        const last = newEntries[newEntries.length - 1];
        lastCursorRef.current = { created_at: last.created_at, id: last.id };
      }
    } catch (err: any) {
      console.error(err);
      showAlert(err?.message ?? "Failed to load messages", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!hasMore) return;

    const el = loadMoreRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first.isIntersecting && !loading) {
          fetchPage(false);
        }
      },
      {
        root: null, // viewport
        rootMargin: "200px", // preload before hitting bottom
        threshold: 0,
      }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [hasMore, loading, view, search]);

  // selection helpers
  const allSelectedCount = useMemo(
    () => Object.values(selectedIds).filter(Boolean).length,
    [selectedIds]
  );

  function toggleSelect(id: string) {
    setSelectedIds((p) => ({ ...p, [id]: !p[id] }));
  }

  function selectAllCurrent() {
    const map: Record<string, boolean> = {};
    messages.forEach((m) => (map[m.id] = true));
    setSelectedIds(map);
  }

  function clearSelection() {
    setSelectedIds({});
  }

  // open a message -> set selectedId and mark read if new
  async function openMessage(id: string) {
    setSelectedId(id);

    if (isMobile) {
      document.body.style.overflow = "hidden";
    }

    const msg = messages.find((m) => m.id === id);

    if (!msg) return;
    setSelectedId(id);

    if (msg.status === "new") {
      // optimistic update
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status: "read" } : m))
      );
      try {
        const res = await fetch("/api/admin/messages/mark-read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: [id] }),
        });
        if (!res.ok) {
          throw new Error("Failed to mark read");
        }
        // update unread count locally
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch (err) {
        console.error(err);
      }
    }
  }

  function TimeAgo({ iso }: { iso?: string }) {
    const now = useNow(1000);

    if (!iso) return null;

    try {
      return (
        <span>
          {formatDistanceToNowStrict(parseISO(iso), {
            addSuffix: true,
          })}
        </span>
      );
    } catch {
      return <span>{iso}</span>;
    }
  }

  async function quickAction(
    action:
      | "mark-read"
      | "mark-unread"
      | "archive"
      | "unarchive"
      | "restore"
      | "delete",
    id: string
  ) {
    try {
      const res = await fetch(`/api/admin/messages/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }),
      });

      if (!res.ok) throw new Error("Action failed");

      // 🔥 IMPORTANT: remove item from current view when needed
      setMessages((prev) => {
        // move to bin → remove from all non-bin views
        if (action === "delete" && view !== "bin") {
          return prev.filter((m) => m.id !== id);
        }

        // archive → remove from inbox/unread
        if (action === "archive" && view !== "archived") {
          return prev.filter((m) => m.id !== id);
        }

        // unarchive → remove from archived view
        if (action === "unarchive" && view === "archived") {
          return prev.filter((m) => m.id !== id);
        }

        // restore → remove from bin view
        if (action === "restore" && view === "bin") {
          return prev.filter((m) => m.id !== id);
        }

        // otherwise just update status
        return prev.map((m) => {
          if (m.id !== id) return m;

          if (action === "mark-read") return { ...m, status: "read" };
          if (action === "mark-unread") return { ...m, status: "new" };
          if (action === "archive") return { ...m, status: "archived" };
          if (action === "unarchive") return { ...m, status: "read" };

          return m;
        });
      });

      // unread counter sync
      if (action === "mark-read") {
        setUnreadCount((c) => Math.max(0, c - 1));
      }

      if (action === "mark-unread") {
        setUnreadCount((c) => c + 1);
      }
    } catch {
      showAlert("Action failed", "error");
    }
  }

  function closeMessage() {
    setSelectedId(null);
    document.body.style.overflow = "";
  }

  /* ----------------------
     BULK ACTIONS (confirm-driven)
     ---------------------- */
  function confirmBulk(
    action:
      | "delete"
      | "archive"
      | "mark-read"
      | "mark-unread"
      | "permanent-delete"
      | "unarchive"
      | "restore"
  ) {
    const ids = Object.entries(selectedIds)
      .filter(([, v]) => v)
      .map(([k]) => k);

    if (ids.length === 0) {
      showAlert("Select at least one message", "error");
      return;
    }

    const titleMap: Record<string, string> = {
      delete: "Confirm Delete",
      "permanent-delete": "Confirm Permanent Delete",
      archive: "Confirm Archive",
      unarchive: "Confirm Unarchive",
      restore: "Confirm Restore",
      "mark-read": "Confirm Mark as Read",
      "mark-unread": "Confirm Mark as Unread",
    };

    setConfirm({
      open: true,
      action,
      ids,
      title: titleMap[action],
      description: "Are you sure you want to proceed?",
    });
  }

  // single action via hover/top-left -> open confirm modal
  function confirmSingle(
    action:
      | "delete"
      | "archive"
      | "mark-read"
      | "permanent-delete"
      | "mark-unread"
      | "unarchive"
      | "restore",
    id?: string
  ) {
    setConfirm({
      open: true,
      action,
      ids: id ? [id] : undefined,
      title: undefined,
      description: undefined,
    });
  }

  async function runConfirm() {
    if (!confirm.open || !confirm.action) return;
    const ids =
      confirm.ids ??
      Object.entries(selectedIds)
        .filter(([, v]) => v)
        .map(([k]) => k);
    if (ids.length === 0) {
      setConfirm({ open: false });
      return;
    }

    setConfirm({ open: false });

    try {
      if (confirm.action === "mark-read") {
        const res = await fetch("/api/admin/messages/mark-read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) throw new Error("Failed to mark read");
        setMessages((prev) =>
          prev.map((m) => (ids.includes(m.id) ? { ...m, status: "read" } : m))
        );
        setSelectedIds({});
        setUnreadCount((c) => Math.max(0, c - ids.length));
        showAlert("Marked as read", "success");
      } else if (confirm.action === "mark-unread") {
        const res = await fetch("/api/admin/messages/mark-unread", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) throw new Error("Failed to mark unread");
        setMessages((prev) =>
          prev.map((m) => (ids.includes(m.id) ? { ...m, status: "new" } : m))
        );
        setSelectedIds({});
        setUnreadCount((c) => c + ids.length);
        showAlert("Marked as unread", "success");
      } else if (confirm.action === "unarchive") {
        const res = await fetch("/api/admin/messages/unarchive", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) throw new Error("Failed to unarchive");
        // remove unarchived from current list (if viewing archived)
        setMessages((prev) => prev.filter((m) => !ids.includes(m.id)));
        setSelectedIds({});
        showAlert("Unarchived", "success");
      } else if (confirm.action === "archive") {
        const res = await fetch("/api/admin/messages/archive", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) throw new Error("Failed to archive");
        // remove archived from current list when viewing archive isn't the destination
        setMessages((prev) => prev.filter((m) => !ids.includes(m.id)));
        setSelectedIds({});
        showAlert("Archived", "success");
      } else if (confirm.action === "restore") {
        const res = await fetch("/api/admin/messages/restore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) throw new Error("Failed to restore");
        // remove restored from Bin
        setMessages((prev) => prev.filter((m) => !ids.includes(m.id)));
        setSelectedIds({});
        showAlert("Restored", "success");
      } else if (confirm.action === "delete") {
        const res = await fetch("/api/admin/messages/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) throw new Error("Failed to delete");
        setMessages((prev) => prev.filter((m) => !ids.includes(m.id)));
        setSelectedIds({});
        showAlert("Moved to Bin", "success");
      } else if (confirm.action === "permanent-delete") {
        const res = await fetch("/api/admin/messages/delete-permanent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) throw new Error("Failed to delete permanently");
        setMessages((prev) => prev.filter((m) => !ids.includes(m.id)));
        setSelectedIds({});
        showAlert("Deleted permanently", "success");
      }
    } catch (err: any) {
      console.error(err);
      showAlert(err?.message ?? "Action failed", "error");
    }
  }

  /* ----------------------
     Render helpers
     ---------------------- */
  function renderMessageDetail(m: Message) {
    return (
      <div className="flex flex-col w-full h-full justify-start items-start">
        {/* ACTIONS */}
        <div className="flex flex-wrap items-center gap-2 mb-3 w-full">
          {(view == "inbox" || view == "unread") && (
            <>
              {m.status === "new" ? (
                <button
                  onClick={() => confirmSingle("mark-read", m.id)}
                  className="flex gap-2 justify-center items-center px-3 py-2 border border-badge-border rounded-full hover:bg-input-background"
                >
                  <MailOpen size={16} /> Mark read
                </button>
              ) : (
                <button
                  onClick={() => confirmSingle("mark-unread", m.id)}
                  className="flex gap-2 justify-center items-center px-3 py-2 border border-badge-border rounded-full hover:bg-input-background"
                >
                  <Mail size={16} /> Mark unread
                </button>
              )}
            </>
          )}

          {view === "archived" ? (
            <button
              onClick={() => confirmSingle("unarchive", m.id)}
              className="flex gap-2 justify-center items-center px-3 py-2 border border-badge-border rounded-full hover:bg-input-background"
            >
              <ArchiveRestore size={16} /> Unarchive
            </button>
          ) : view === "bin" ? (
            <button
              onClick={() => confirmSingle("restore", m.id)}
              className="flex gap-2 justify-center items-center px-3 py-2 border border-badge-border rounded-full hover:bg-input-background"
            >
              <Inbox size={16} /> Restore
            </button>
          ) : (
            <button
              onClick={() => confirmSingle("archive", m.id)}
              className="flex gap-2 justify-center items-center px-3 py-2 border border-badge-border rounded-full hover:bg-input-background"
            >
              <Archive size={16} /> Archive
            </button>
          )}

          {view === "bin" ? (
            <button
              onClick={() => confirmSingle("permanent-delete", m.id)}
              className="flex gap-2 text-rose-600 justify-center items-center px-3 py-2 border border-rose-300 rounded-full hover:bg-rose-100"
            >
              <Trash2 size={16} /> Delete permanently
            </button>
          ) : (
            <button
              onClick={() => confirmSingle("delete", m.id)}
              className="flex gap-2 text-rose-600 justify-center items-center px-3 py-2 border border-rose-300 rounded-full hover:bg-rose-100"
            >
              <Trash2 size={16} /> Move to Bin
            </button>
          )}
        </div>

        {/* META */}
        <div>
          <h3 className="text-2xl font-medium">{m.name || "Name"}</h3>

          <div className="text-sm text-muted-foreground mt-1">
            <TimeAgo iso={m.created_at} />
          </div>

          <div className="flex flex-wrap gap-2 mt-3">
            <div className="flex items-center gap-2 text-sm bg-input-background px-3 py-1 rounded-full">
              <Mail className="w-4" />
              <a href={`mailto:${m.email}`}>{m.email}</a>
            </div>

            {m.phone && (
              <div className="flex items-center gap-2 text-sm bg-input-background px-3 py-1 rounded-full">
                <Phone className="w-4" />
                <a href={`tel:${m.phone}`}>{m.phone}</a>
              </div>
            )}
          </div>
        </div>

        <hr className="my-3 border border-badge-border w-full" />

        {!!m.quote_items?.length && (
          <section aria-label="Requested stones" className="flex flex-col gap-3">
            <h4 className="font-medium text-lg">Quote request: {m.quote_items.length} stones</h4>
            {m.quote_items.map(item => <div key={item.id} className="rounded-xl border border-badge-border bg-input-background p-3">
              <p className="font-semibold">{item.name} <span className="font-normal opacity-70">#{item.serial_number}</span></p>
              {item.quantity && <p className="text-sm break-words">Quantity / size: {item.quantity}</p>}
              {item.notes && <p className="text-sm break-words">Notes: {item.notes}</p>}
            </div>)}
          </section>
        )}
        {!!m.notification_status && (
          <p role="status" className="text-sm opacity-70">Email notification: {m.notification_status === "sent" ? "sent" : m.notification_status === "admin_sent" ? "received by team; customer confirmation incomplete" : m.notification_status === "failed" ? "failed; inquiry safely saved" : "pending"}</p>
        )}
        {/* MESSAGE BODY */}
        <div className="prose max-w-none whitespace-pre-wrap">
          {(m.message ?? "").split("\n").map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col p-1 md:p-3 h-[-webkit-fill-available]">
      <div className="flex gap-1 md:gap-3 h-full">
        {/* LEFT: list + toolbar */}
        <div className="w-full md:w-96 max-w-full lg:max-w-md flex flex-col gap-1 md:gap-3 h-full min-h-0">
          <div className="flex flex-col gap-1 md:gap-3">
            {/* Title */}
            <div className="flex-1 text-5xl md:text-7xl font-light py-1 h-full">
              Inquiries
            </div>
            {/* Tabs */}
            <div className="flex h-fit items-center justify-around">
              <div className="relative w-full justify-between flex rounded-full gap-1">
                {[
                  { key: "inbox", label: "Inbox" },
                  {
                    key: "unread",
                    label: (
                      <div className="flex justify-center items-center">
                        Unread
                        {unreadCount > 0 && (
                          <span
                            className={`ml-2 rounded-full w-2 h-2 ${
                              view === "unread"
                                ? "bg-background "
                                : "bg-foreground"
                            }`}
                          ></span>
                        )}
                      </div>
                    ),
                  },
                  { key: "archived", label: "Archived" },
                  { key: "bin", label: "Bin" },
                ].map((item) => {
                  const isActive = view === item.key;

                  return (
                    <button
                      key={item.key}
                      onClick={() => setView(item.key as any)}
                      className="relative p-2 text-sm rounded-full items-center text-center w-full z-10 text-gray-600"
                    >
                      {/* Active moving pill */}
                      {isActive && (
                        <motion.div
                          layoutId="messages-view-pill"
                          className="absolute inset-0 bg-black rounded-full w-full"
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 35,
                          }}
                        />
                      )}

                      {/* Label */}
                      <span
                        className={`relative flex z-10 transition-all w-full text-center items-center justify-center text-sm ${
                          isActive ? "text-white" : "text-gray-600"
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search */}
            <div ref={searchRef} className="relative h-fit">
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => {
                  if (search.trim()) setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchOpen(false);
                  }
                }}
                placeholder="Search sender or message"
                className="w-full rounded-full border px-4 py-2 bg-input-background border-input-border"
              />

              <Search
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />

              {/* 🔽 Search dropdown */}
              {searchOpen && searchResults && (
                <div className="absolute mt-1 md:mt-3 w-full bg-white rounded-2xl border border-badge-border shadow-lg z-30 overflow-hidden">
                  {/* Senders */}
                  {searchResults.senders.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 text-xs text-muted-foreground mb-1">
                        Senders
                      </div>

                      {searchResults.senders.map((m) => (
                        <button
                          key={`sender-${m.id}`}
                          onClick={() => {
                            setSearch(m.email);
                            setSearchOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-100"
                        >
                          <div className="font-medium">{m.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {m.email}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Messages */}
                  {searchResults.messages.length > 0 && (
                    <div className="border-t border-badge-border p-2">
                      <div className="px-2 text-xs text-muted-foreground mb-1">
                        Messages
                      </div>

                      {searchResults.messages.map((m) => (
                        <button
                          key={`msg-${m.id}`}
                          onClick={() => {
                            openMessage(m.id);
                            setSearch("");
                            setSearchOpen(false); // ✅ CLOSE DROPDOWN
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-100"
                        >
                          <div className="font-medium truncate">{m.name}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {m.message}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.senders.length === 0 &&
                    searchResults.messages.length === 0 && (
                      <div className="p-4 text-sm text-muted-foreground text-center">
                        No results
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>

          {/* LIST */}
          <div className="h-full overflow-hidden">
            <div className="flex flex-col border border-badge-border rounded-2xl h-full">
              <div className="flex flex-col gap-2 h-fit sticky top-0 z-10">
                {allSelectedCount > 0 ? (
                  <div className="flex items-center gap-3 p-3 rounded-xl z-10">
                    <div className="flex items-center gap-2">
                      <AnimatedCheckbox
                        checked={
                          allSelectedCount > 0 &&
                          allSelectedCount === messages.length
                        }
                        indeterminate={
                          allSelectedCount > 0 &&
                          allSelectedCount < messages.length
                        }
                        onChange={
                          allSelectedCount > 0
                            ? clearSelection
                            : selectAllCurrent
                        }
                      />
                    </div>

                    <div className="flex items-center gap-1">
                      {/* Read */}
                      {(view === "inbox" || view == "unread") && (
                        <Tooltip label="Mark as read">
                          <button
                            className="cursor-pointer p-2 aspect-square rounded-full hover:bg-gray-200"
                            onClick={() => confirmBulk("mark-read")}
                          >
                            <MailOpen className="h-4 w-4" />
                          </button>
                        </Tooltip>
                      )}

                      {/* Archive / Unarchive / Restore */}
                      {view === "archived" ? (
                        <Tooltip label="Unarchive">
                          <button
                            className="cursor-pointer p-2 aspect-square rounded-full hover:bg-gray-200"
                            onClick={() => confirmBulk("unarchive")}
                          >
                            <ArchiveRestore className="h-4 w-4" />
                          </button>
                        </Tooltip>
                      ) : view === "bin" ? (
                        <Tooltip label="Restore">
                          <button
                            className="cursor-pointer p-2 aspect-square rounded-full hover:bg-gray-200"
                            onClick={() => confirmBulk("restore")}
                          >
                            <Inbox className="h-4 w-4" />
                          </button>
                        </Tooltip>
                      ) : (
                        <Tooltip label="Archive">
                          <button
                            className="cursor-pointer p-2 aspect-square rounded-full hover:bg-gray-200"
                            onClick={() => confirmBulk("archive")}
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        </Tooltip>
                      )}

                      {/* Delete */}
                      {view === "bin" ? (
                        <Tooltip label="Delete permanently">
                          <button
                            className="text-rose-600 cursor-pointer p-2 aspect-square rounded-full hover:bg-gray-200"
                            onClick={() => confirmBulk("permanent-delete")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </Tooltip>
                      ) : (
                        <Tooltip label="Move to bin">
                          <button
                            className="text-rose-600 cursor-pointer p-2 aspect-square rounded-full hover:bg-gray-200"
                            onClick={() => confirmBulk("delete")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </Tooltip>
                      )}

                      <Tooltip label="Clear selection">
                        <button
                          className="cursor-pointer p-2 aspect-square rounded-full hover:bg-gray-200"
                          onClick={clearSelection}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </Tooltip>
                    </div>

                    <div className="ml-auto text-sm text-muted-foreground">
                      {allSelectedCount} selected
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-3 rounded-xl">
                    <AnimatedCheckbox
                      checked={false}
                      onChange={selectAllCurrent}
                    />
                    <div className="text-sm text-muted-foreground">
                      Select all
                    </div>
                  </div>
                )}
              </div>

              <Scrollbar className="h-full overflow-y-auto">
                {/* Initial loading skeleton */}
                {loading && messages.length === 0 && (
                  <div className="flex flex-col gap-2 p-2">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <MessageRowSkeleton key={`initial-${i}`} />
                    ))}
                  </div>
                )}

                {/* Empty states */}
                {!loading && messages.length === 0 && view !== "bin" && (
                  <div className="flex flex-col items-center gap-6 text-center py-10 text-muted-foreground h-fit">
                    <img src="/no-messages.svg" className="max-h-48 h-full" />
                    No messages
                  </div>
                )}

                {!loading && messages.length === 0 && view === "bin" && (
                  <div className="flex flex-col items-center gap-6 text-center py-10 text-muted-foreground h-full">
                    <img src="/empty-bin.svg" className="max-h-48 h-full" />
                    Your Bin is Empty
                  </div>
                )}

                {messages.map((m) => {
                  const isSelected = !!selectedIds[m.id];
                  const isActive = selectedId === m.id;

                  return (
                    <div
                      key={m.id}
                      className={`group relative flex gap-3 items-center p-3 w-full cursor-pointer overflow-hidden shrink-0 ${
                        isActive ? "bg-input-background" : "hover:bg-gray-50"
                      }`}
                      onClick={() => openMessage(m.id)}
                    >
                      {/* Custom checkbox */}
                      <div onClick={(e) => e.stopPropagation()}>
                        <AnimatedCheckbox
                          checked={isSelected}
                          onChange={() => toggleSelect(m.id)}
                        />
                      </div>

                      {/* Sender / meta */}
                      <div className="flex-1 flex min-w-0 w-full">
                        <div className="flex justify-between items-start gap-2 w-full">
                          <div className="truncate flex items-center w-full">
                            {/* Unread indicator dot */}

                            <div className="w-full">
                              <div className="w-full justify-between flex">
                                <div
                                  className={`flex text-black items-center truncate ${
                                    m.status === "new"
                                      ? "font-bold"
                                      : "font-medium"
                                  }`}
                                >
                                  {m.status === "new" && (
                                    <span className="flex w-2 h-2 rounded-full bg-accent mr-2" />
                                  )}
                                  {m.name}
                                </div>
                                <div className="text-xs text-muted-foreground whitespace-nowrap">
                                  <TimeAgo iso={m.created_at} />
                                </div>
                              </div>
                              <div
                                className={`text-xs text-muted-foreground truncate ${
                                  m.status === "new"
                                    ? "font-medium"
                                    : "font-light"
                                }`}
                              >
                                {m.email}
                                {m.phone ? ` • ${m.phone}` : ""}
                              </div>
                            </div>
                          </div>
                        </div>
                        {/* NOTE: per your request we removed the message body snippet from left list */}
                      </div>

                      {/* Hover actions (shown on hover) */}
                      <div
                        className="
    absolute inset-y-0 right-0
    flex items-center gap-2
    pr-2 pl-24
    bg-linear-to-l from-white via-white/80 to-transparent
    opacity-0 translate-x-2 pointer-events-none
    transition-all duration-200 ease-out
    group-hover:opacity-100
    group-hover:translate-x-0
    group-hover:pointer-events-auto
  "
                      >
                        {/* Read / Unread */}
                        {(view === "inbox" || view === "unread") &&
                          (m.status === "new" ? (
                            <button
                              className="p-2 rounded-full hover:bg-gray-200"
                              onClick={(e) => {
                                e.stopPropagation();
                                quickAction("mark-read", m.id);
                              }}
                            >
                              <MailOpen className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              className="p-2 rounded-full hover:bg-gray-200"
                              onClick={(e) => {
                                e.stopPropagation();
                                quickAction("mark-unread", m.id);
                              }}
                            >
                              <Mail className="h-4 w-4" />
                            </button>
                          ))}

                        {/* Archive / Restore */}
                        {view === "archived" ? (
                          <button
                            className="p-2 rounded-full hover:bg-gray-200"
                            onClick={(e) => {
                              e.stopPropagation();
                              quickAction("unarchive", m.id);
                            }}
                          >
                            <ArchiveRestore className="h-4 w-4" />
                          </button>
                        ) : view === "bin" ? (
                          <button
                            className="p-2 rounded-full hover:bg-gray-200"
                            onClick={(e) => {
                              e.stopPropagation();
                              quickAction("restore", m.id);
                            }}
                          >
                            <Inbox className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            className="p-2 rounded-full hover:bg-gray-200"
                            onClick={(e) => {
                              e.stopPropagation();
                              quickAction("archive", m.id);
                            }}
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        )}

                        {/* Delete */}
                        {view === "bin" ? (
                          <button
                            className="p-2 rounded-full hover:bg-gray-200 text-rose-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              confirmSingle("permanent-delete", m.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            className="p-2 rounded-full hover:bg-gray-200 text-rose-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              quickAction("delete", m.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {loading && messages.length > 0 && (
                  <div className="flex flex-col gap-2 mt-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <MessageRowSkeleton key={`more-${i}`} />
                    ))}
                  </div>
                )}

                {/* Infinite scroll sentinel */}
                {hasMore && (
                  <div
                    ref={loadMoreRef}
                    className="h-10 w-full flex items-center justify-center"
                  >
                    {loading && (
                      <span className="text-xs text-muted-foreground">
                        Loading more…
                      </span>
                    )}
                  </div>
                )}
              </Scrollbar>
            </div>
          </div>
        </div>

        {/* RIGHT: detail pane */}
        {!isMobile && (
          <Scrollbar className="hidden md:flex flex-col flex-1 border border-badge-border rounded-2xl p-6 bg-white h-full w-full overflow-y-auto">
            {!selectedId && (
              <div className="h-full w-full flex text-2xl flex-col text-center justify-center items-center gap-12 p-12">
                <img src="/no-detail.svg" className="max-h-48 h-full" />
                <div>Select a message to view details</div>
              </div>
            )}

            {selectedId &&
              (() => {
                const m = messages.find((x) => x.id === selectedId);
                if (!m)
                  return (
                    <div className="text-muted-foreground">
                      Message not found.
                    </div>
                  );

                return renderMessageDetail(m);
              })()}
          </Scrollbar>
        )}

        {/* 📱 Mobile bottom sheet */}
        <AnimatePresence>
          {isMobile && selectedId && (
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{
                ease: "circInOut",
              }}
              className="fixed inset-x-0 bottom-0 top-22 z-50 bg-white rounded-t-4xl p-4 shadow-xl mx-3 flex flex-col"
            >
              {/* Header */}
              <div className="flex justify-between items-center mb-3">
                <div className="text-sm font-medium">Message</div>
                <button onClick={closeMessage}>
                  <X />
                </button>
              </div>

              {/* Content */}
              {(() => {
                const m = messages.find((x) => x.id === selectedId);
                if (!m) return null;

                return (
                  <div className="flex-1 overflow-y-auto">
                    {renderMessageDetail(m)}
                  </div>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <ConfirmDialog
        open={confirm.open}
        title={confirm.title ?? "Confirm action"}
        description={confirm.description ?? "Are you sure?"}
        confirmText="Yes"
        cancelText="Cancel"
        confirmVariant={
          confirm.action === "permanent-delete" ? "danger" : undefined
        }
        onConfirm={runConfirm}
        onCancel={() => setConfirm({ open: false })}
      />
    </div>
  );
}
