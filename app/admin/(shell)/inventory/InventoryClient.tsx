// app/admin/(shell)/inventory/InventoryClient.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { getTagGroupIcon } from "@/lib/constants/icons";
import { Check, Edit, Filter, Hash, Plus, Search, Trash2 } from "lucide-react";
import { EntryCardSkeleton } from "@/components/admin/catalogue/EntryCardSkeleton";
import Pagination from "@/components/ui/Pagination";

type Tag = {
  id: string;
  name: string;
};

type TagGroup = {
  id: string;
  name: string;
  icon: string;
  tags: Tag[];
};

type TagShape = {
  id: string;
  name: string;
  group: {
    icon: string;
  };
};

type InventoryEntry = {
  id: string;
  serial_number: string;
  name: string;
  description: string | null;
  image_url: string | null;
  status: "draft" | "published";
  updated_at: string;
  tags: TagShape[];
};

type InventoryFilters = {
  status: "draft" | "published" | null;
  tagIds: string[];
};

export default function InventoryClient() {
  const router = useRouter();
  const [entries, setEntries] = useState<InventoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasFetchedForQuery, setHasFetchedForQuery] = useState(false);
  const pageSize = 10;
  const [loadError, setLoadError] = useState("");
  const [totalPages, setTotalPages] = useState<number | null>(null);

  const isEmptyResult = hasFetchedForQuery && entries.length === 0 && !loading && !loadError;
  const [searchInput, setSearchInput] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<InventoryFilters>({
    status: null,
    tagIds: [],
  });
  const [appliedFilters, setAppliedFilters] = useState<InventoryFilters>({
    status: null,
    tagIds: [],
  });
  const [tagGroups, setTagGroups] = useState<TagGroup[]>([]);

  const queryKey = JSON.stringify({
    searchInput,
    appliedFilters,
  });

  const requestIdRef = useRef(0);
  const previousQuery = useRef(queryKey);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  const initialPage =
    typeof window !== "undefined"
      ? Number(new URLSearchParams(window.location.search).get("page") ?? 1)
      : 1;

  const [page, setPage] = useState(
    Number.isFinite(initialPage) && initialPage > 0 ? initialPage : 1,
  );

  function updatePageInUrl(p: number) {
    const params = new URLSearchParams(window.location.search);
    params.set("page", String(p));
    window.history.pushState({}, "", `?${params.toString()}`);
  }

  function goToPage(p: number) {
    setPage(p);
    updatePageInUrl(p);
  }

  function parseSearch() {
    if (searchInput.startsWith("#")) {
      return {
        q: searchInput.slice(1).trim(),
        mode: "serial" as const,
      };
    }

    return {
      q: searchInput.trim(),
      mode: "all" as const,
    };
  }

  function applyFilters() {
    setAppliedFilters(draftFilters);
    setIsFilterOpen(false);
  }

  function clearFilters() {
    const empty = { status: null, tagIds: [] };
    setDraftFilters(empty);
    setAppliedFilters(empty);
    setIsFilterOpen(false);
  }

  useEffect(() => {
    async function loadTags() {
      const res = await fetch("/api/tags/list");
      const data = await res.json();
      setTagGroups(data.groups ?? []);
    }

    loadTags();
  }, []);

  useEffect(() => {
    if (!isFilterOpen) return;

    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;

      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        filterButtonRef.current &&
        !filterButtonRef.current.contains(target)
      ) {
        setIsFilterOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isFilterOpen]);

  const fetchPage = useCallback(
    async (pageNumber: number) => {
      const requestId = ++requestIdRef.current;

      setLoading(true);
      setLoadError("");

      try {
        const { q, mode } = parseSearch();
        const params = new URLSearchParams();

        params.set("limit", String(pageSize));
        params.set("page", String(pageNumber));

        if (q) {
          params.set("q", q);
          params.set("mode", mode);
        }

        if (appliedFilters.status) {
          params.set("status", appliedFilters.status);
        }

        if (appliedFilters.tagIds.length > 0) {
          params.set("tagIds", appliedFilters.tagIds.join(","));
        }

        const res = await fetch(
          `/api/admin/catalogue/list?${params.toString()}`,
        );

        const json = await res.json();
        if (!res.ok) throw new Error("Unable to load catalogue. Please retry.");

        // 🚨 Ignore stale responses
        if (requestId !== requestIdRef.current) return;

        setEntries(json.entries ?? []);
        setHasFetchedForQuery(true);

        if (typeof json.totalCount === "number") {
          const pages = Math.max(1, Math.ceil(json.totalCount / pageSize));
          setTotalPages(pages);
          if (pageNumber > pages) { setPage(pages); updatePageInUrl(pages); }
        }
      } catch {
        if (requestId === requestIdRef.current) { setLoadError("Unable to load catalogue. Please retry."); setEntries([]); setTotalPages(null); }
      } finally {
        // Only stop loading if this is the latest request
        if (requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [pageSize, appliedFilters, searchInput],
  );

  useEffect(() => {
    // New search/filter resets pagination before the one debounced fetch;
    // invalidate in-flight results immediately to prevent stale counts.
    const queryChanged = previousQuery.current !== queryKey;
    previousQuery.current = queryKey;
    ++requestIdRef.current;
    if (queryChanged) {
      setLoading(true);
      setTotalPages(null);
      setHasFetchedForQuery(false);
      setEntries([]);
      if (page !== 1) {
        setPage(1);
        updatePageInUrl(1);
        return;
      }
    }
    const timeout = setTimeout(() => fetchPage(page), queryChanged ? 250 : 0);
    return () => { clearTimeout(timeout); ++requestIdRef.current; };
  }, [page, fetchPage, queryKey]);

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InventoryEntry | null>(null);

  const activeFilterCount =
    (appliedFilters.status ? 1 : 0) + appliedFilters.tagIds.length;

  function openDeleteDialog(entry: InventoryEntry) {
    setDeleteTarget(entry);
    setShowDeleteDialog(true);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    const res = await fetch("/api/admin/catalogue/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entryId: deleteTarget.id }),
    });

    if (!res.ok) { setLoadError("Unable to delete stone. Please retry."); return; }
    await fetchPage(page);

    setShowDeleteDialog(false);
  }

  return (
    <div className="flex flex-col p-1 md:p-3 flex-1 h-[-webkit-fill-available]">
      {/* Title */}
      <div className="text-5xl md:text-7xl font-light py-1">
        Catalogue Management
      </div>
      {/* Toolbar */}
      <div className="flex relative items-center justify-between py-1 md:py-3 bg-card-background z-40">
        <div className="flex w-full flex-col md:flex-row items-stretch md:items-center gap-1 md:gap-3">
          <div className="flex gap-1 w-full md:w-fit">
            {/* FILTER */}
            <button
              ref={filterButtonRef}
              onClick={() => setIsFilterOpen((v) => !v)}
              className="h-14 w-fit rounded-full bg-card-background border border-input-border hover:bg-input-background
   flex items-center justify-center md:justify-start whitespace-nowrap"
            >
              <div className="flex items-center gap-2 pr-1 pl-4">
                {/* Label on md+, icon on mobile */}
                <span className="flex text-2xl">Filter</span>

                <span
                  className="min-w-12 h-12 rounded-full bg-foreground text-background text-lg
                         flex items-center justify-center font-medium"
                >
                  {activeFilterCount}
                </span>
              </div>
            </button>

            {/* ADD ENTRY */}
            <button
              onClick={() => router.push("/admin/entry/new")}
              className="flex w-full md:hidden h-14 rounded-full bg-foreground text-card-background hover:bg-foreground/80 items-center justify-center gap-3 px-4 text-2xl font-thin whitespace-nowrap"
            >
              <Plus className="h-6 w-6" />
              <span>New entry</span>
            </button>
          </div>

          {/* SEARCH */}
          <div className="relative flex-1">
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search (#serial or text)"
              className="w-full h-14 rounded-full border py-3 pl-6 pr-14 text-2xl
                 outline-none border-input-border bg-input-background"
            />

            <Search
              size={22}
              className={`pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 ${
                searchInput ? "text-foreground" : "text-gray-400"
              }`}
            />
          </div>

          {/* ADD ENTRY */}
          <button
            onClick={() => router.push("/admin/entry/new")}
            className="hidden md:flex h-14 rounded-full bg-foreground text-card-background hover:bg-foreground/80 items-center justify-center gap-3 px-4 text-2xl font-thin whitespace-nowrap"
          >
            <Plus className="h-6 w-6" />
            <span>New entry</span>
          </button>
        </div>

        {/* Filter dropdown */}
        {isFilterOpen && (
          <div
            ref={dropdownRef}
            className="absolute left-0 top-31 md:top-20 z-50 max-w-96 rounded-3xl border bg-card-background border-input-border p-6 shadow-lg"
          >
            <div className="overflow-y-auto space-y-3 max-h-96">
              {/* Tag groups */}
              {tagGroups.map((group) => (
                <div key={group.id}>
                  <div className="flex items-center gap-3 text-xl font-medium py-1">
                    {getTagGroupIcon(group.icon)}
                    {group.name}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {group.tags.map((tag) => {
                      const active = draftFilters.tagIds.includes(tag.id);

                      return (
                        <button
                          key={tag.id}
                          onClick={() =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              tagIds: active
                                ? prev.tagIds.filter((id) => id !== tag.id)
                                : [...prev.tagIds, tag.id],
                            }))
                          }
                          className={`rounded-full bg-badge-background border border-badge-border p-1 text-sm ${
                            active ? "bg-foreground text-background" : ""
                          }`}
                        >
                          <div className="flex justify-center items-center px-2">
                            {active && (
                              <Check className="inline-block h-4 w-4 mr-1" />
                            )}
                            {tag.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="mt-4 flex justify-between">
              <button onClick={clearFilters} className="text-lg underline">
                Clear
              </button>
              <button
                onClick={applyFilters}
                className="rounded-full bg-black p-1 text-lg text-background px-4 hover:bg-gray-800"
              >
                Apply
              </button>
            </div>
          </div>
        )}
      </div>

      {isEmptyResult && (
        <div className="flex flex-col items-center justify-center text-text-muted h-full overflow-y-auto">
          <img
            src="/no-results.svg"
            title="No Results Found"
            className="w-60 md:w-96 h-full mb-6"
          />
          <div className="text-2xl font-medium">No entries found</div>
          <div className="text-lg opacity-70 mt-1">
            Try adjusting your search or filters
          </div>
        </div>
      )}

      {/* Compact inventory bento grid: full data remains visible, no hidden hover controls. */}
      <div className="overflow-y-auto overflow-x-hidden min-h-0 flex-1">
        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-2 md:gap-3 items-start">
          {loading ? Array.from({length:pageSize},(_,idx)=><EntryCardSkeleton key={idx}/>) : entries.map(entry=>(
            <article key={entry.id} className="rounded-3xl border border-badge-border bg-white p-3 md:p-4 flex flex-col gap-3 min-w-0 transition-colors motion-reduce:transition-none hover:border-gray-300">
              <div className="flex gap-3 flex-wrap sm:flex-nowrap items-start">
                <div className="w-24 sm:w-32 md:w-36 aspect-square shrink-0 rounded-2xl overflow-hidden bg-input-background border border-badge-border">
                  {entry.image_url?<img src={entry.image_url} alt={entry.name} loading="lazy" className="w-full h-full object-cover"/>:<div className="w-full h-full flex items-center justify-center flex-col gap-1 text-xs opacity-60"><img src="/image-placeholder.svg" alt="" className="w-12"/>No image</div>}
                </div>
                <div className="flex-1 min-w-[120px] flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-badge-border bg-badge-background px-2 py-1 text-xs font-medium break-all flex items-center gap-1"><Hash size={14}/>{entry.serial_number}</span>
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${entry.status==="published"?"bg-black text-white":"border border-badge-border bg-input-background"}`}>{entry.status==="published"?"Published":"Draft"}</span>
                  </div>
                  <h2 className="text-2xl font-medium break-words leading-tight">{entry.name}</h2>
                  {entry.description&&<p className="text-sm text-gray-600 break-words whitespace-pre-wrap">{entry.description}</p>}
                  <div className="flex flex-wrap gap-1">
                    {Object.values(entry.tags.reduce<Record<string,{icon:string;names:string[]}>>((acc,tag)=>{const key=tag.group.icon;(acc[key]??={icon:key,names:[]}).names.push(tag.name);return acc;},{})).map((group,idx)=><span key={idx} className="flex gap-1 items-start rounded-2xl border border-badge-border bg-badge-background px-2 py-1 text-xs min-w-0"><span className="shrink-0">{getTagGroupIcon(group.icon)}</span><span className="break-words">{group.names.join(" · ")}</span></span>)}
                  </div>
                </div>
              </div>
              <div className="flex justify-between items-center gap-2 border-t border-badge-border pt-2 flex-wrap">
                <span className="text-xs opacity-60">Updated {entry.updated_at?new Date(entry.updated_at).toLocaleDateString():"—"}</span>
                <div className="flex gap-2 flex-wrap">
                  <button type="button" aria-label={`Edit ${entry.name}`} onClick={()=>router.push(`/admin/entry/${entry.id}/edit`)} className="rounded-full bg-black text-white px-3 py-2 text-sm font-medium flex items-center gap-2 hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-accent"><Edit size={16}/>Edit</button>
                  <button type="button" aria-label={`Delete ${entry.name}`} onClick={()=>openDeleteDialog(entry)} className="rounded-full border border-rose-200 text-rose-600 px-3 py-2 text-sm font-medium flex items-center gap-2 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-accent"><Trash2 size={16}/>Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {loadError && <div role="alert" className="p-3 flex gap-3 items-center">{loadError}<button onClick={() => fetchPage(page)} className="rounded-full border px-4 py-2">Retry</button></div>}
      {!loading && typeof totalPages === "number" && totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={goToPage}
        />
      )}

      {/* Delete dialog */}
      <ConfirmDialog
        open={showDeleteDialog}
        title="Delete entry?"
        description={`This will permanently delete "${deleteTarget?.name}"`}
        confirmText="Delete"
        cancelText="Cancel"
        confirmVariant="danger"
        onConfirm={confirmDelete}
        onCancel={() => setShowDeleteDialog(false)}
      />
    </div>
  );
}
