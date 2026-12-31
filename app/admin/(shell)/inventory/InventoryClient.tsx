// app/admin/(shell)/inventory/InventoryClient.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { getTagGroupIcon } from "@/lib/constants/icons";
import { Check, Edit, Filter, Hash, Plus, Search, Trash2 } from "lucide-react";
import { EntryCardSkeleton } from "@/components/admin/catalogue/EntryCardSkeleton";
import revealStyles from "@/components/ui/skeleton/Skeleton.module.css";
import { uuidPattern } from "@/lib/admin/inventory";
import { PageCache } from "@/lib/admin/page-cache";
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
  const [loading, setLoading] = useState(true);
  const [hasFetchedForQuery, setHasFetchedForQuery] = useState(false);
  const pageSize = 10;
  const [loadError, setLoadError] = useState("");
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [totalCount,setTotalCount]=useState<number|null>(null);
  const [recentId,setRecentId]=useState<string|null>(null);
  useEffect(()=>{
    const saved=new URLSearchParams(window.location.search).get("recent");
    if(!saved||!uuidPattern.test(saved))return;
    setRecentId(saved);
    const timeout=setTimeout(()=>{
      setRecentId(null);const url=new URL(window.location.href);
      if(url.searchParams.get("recent")===saved){url.searchParams.delete("recent");window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}
    },6000);
    return()=>clearTimeout(timeout);
  },[]);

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

  const queryKey = JSON.stringify({q:searchInput.trim(),status:appliedFilters.status,tags:[...appliedFilters.tagIds].sort()});

  const requestIdRef = useRef(0);
  const previousQuery = useRef(queryKey);
  const cache=useRef(new PageCache<{entries:InventoryEntry[];totalCount:number}>(6,30000));
  const prefetchTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  const initialPage =
    typeof window !== "undefined"
      ? Number(new URLSearchParams(window.location.search).get("page") ?? 1)
      : 1;

  const [page, setPage] = useState(
    Number.isFinite(initialPage) && initialPage > 0 ? initialPage : 1,
  );

  function updatePageInUrl(p: number,replace=false) {
    const params = new URLSearchParams(window.location.search);
    params.set("page", String(p));
    if(replace)window.history.replaceState(window.history.state,"",`?${params.toString()}`);
    else window.history.pushState(window.history.state,"",`?${params.toString()}`);
  }

  function goToPage(p: number) {
    if(p===page)return;
    const cached=cache.current.peek(`${queryKey}:${p}`);
    if(cached){setEntries(cached.entries);setTotalCount(cached.totalCount);setLoading(false);}
    else setLoading(true);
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

  const fetchPage = useCallback(async (pageNumber:number,force=false)=>{
    const requestId=++requestIdRef.current;
    if(prefetchTimer.current){clearTimeout(prefetchTimer.current);prefetchTimer.current=null;}
    if(force)cache.current.invalidate();
    const key=`${queryKey}:${pageNumber}`;
    // Keep at most a two-page neighborhood in flight. A back click from
    // page 2 to 1 should retain its existing page-3 prefetch in case the
    // user immediately goes forward; distant jumps and filters still abort.
    cache.current.keepPending([-2,-1,0,1,2].map(delta=>`${queryKey}:${pageNumber+delta}`));
    const {q,mode}=parseSearch();
    const loader=(p:number)=>(signal:AbortSignal)=> {
      const params=new URLSearchParams({limit:String(pageSize),page:String(p)});
      if(q){params.set("q",q);params.set("mode",mode);}
      if(appliedFilters.status)params.set("status",appliedFilters.status);
      if(appliedFilters.tagIds.length)params.set("tagIds",[...appliedFilters.tagIds].sort().join(","));
      return fetch(`/api/admin/catalogue/list?${params.toString()}`,{signal,cache:"no-store"}).then(async res=>{
        if(!res.ok)throw new Error("Unable to load catalogue. Please retry.");
        const value=await res.json();
        if(!Array.isArray(value.entries)||typeof value.totalCount!=="number")throw new Error("Invalid catalogue result");
        return {entries:value.entries as InventoryEntry[],totalCount:value.totalCount as number};
      });
    };
    setLoadError("");
    if(!cache.current.peek(key))setLoading(true);
    try{
      const result=await cache.current.get(key,loader(pageNumber));
      if(requestId!==requestIdRef.current)return;
      const pages=Math.max(1,Math.ceil(result.totalCount/pageSize));
      setTotalPages(pages);setTotalCount(result.totalCount);setHasFetchedForQuery(true);
      if(pageNumber>pages){setPage(pages);updatePageInUrl(pages,true);return;}
      setEntries(result.entries);
      if(pageNumber<pages){
        const nextKey=`${queryKey}:${pageNumber+1}`;
        prefetchTimer.current=setTimeout(()=>{
          if(requestId===requestIdRef.current && document.visibilityState==="visible"){
            void cache.current.get(nextKey,loader(pageNumber+1)).catch(()=>{});
          }
        },120);
      }
    }catch(error){
      if(requestId===requestIdRef.current && !(error instanceof DOMException&&error.name==="AbortError")){
        setLoadError("Unable to load catalogue. Please retry.");setEntries([]);
      }
    }finally{if(requestId===requestIdRef.current)setLoading(false);}
  },[queryKey,appliedFilters,searchInput]);

  useEffect(()=>{
    const queryChanged=previousQuery.current!==queryKey;
    previousQuery.current=queryKey;
    ++requestIdRef.current;
    if(prefetchTimer.current){clearTimeout(prefetchTimer.current);prefetchTimer.current=null;}
    if(queryChanged){
      cache.current.invalidate();setLoading(true);setTotalPages(null);setTotalCount(null);
      setHasFetchedForQuery(false);setEntries([]);
      if(page!==1){setPage(1);updatePageInUrl(1,true);return;}
    }
    const timeout=setTimeout(()=>void fetchPage(page),queryChanged?250:0);
    return()=>{clearTimeout(timeout);++requestIdRef.current;};
  },[page,fetchPage,queryKey]);
  useEffect(()=>{
    const restore=()=>{const n=Number(new URLSearchParams(window.location.search).get("page")??1);setPage(Number.isSafeInteger(n)&&n>0?n:1);};
    window.addEventListener("popstate",restore);
    return()=>{window.removeEventListener("popstate",restore);cache.current.invalidate();if(prefetchTimer.current)clearTimeout(prefetchTimer.current);};
  },[]);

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
    await fetchPage(page,true);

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
      <div aria-busy={loading} className="overflow-y-auto overflow-x-hidden min-h-0 flex-1">
        <div className="grid grid-cols-1 2xl:grid-cols-2 2xl:auto-rows-fr gap-2 md:gap-3 items-stretch">
          {loading&&<span className="sr-only" role="status">Loading catalogue page {page}</span>}
          {loading ? Array.from({length:pageSize},(_,idx)=><EntryCardSkeleton key={idx}/>) : entries.map((entry,index)=>(
            <article data-admin-stone key={entry.id} style={{animationDelay:`${Math.min(index,5)*20}ms`}} className={`${revealStyles.reveal} rounded-3xl border border-badge-border bg-white p-3 md:p-4 flex flex-col gap-3 min-w-0 transition-colors motion-reduce:transition-none hover:border-gray-300 ${recentId===entry.id?"ring-2 ring-black/15":""}`}>
              <div className="flex gap-3 flex-wrap sm:flex-nowrap items-start">
                <div className="w-24 sm:w-32 md:w-36 aspect-square shrink-0 rounded-2xl overflow-hidden bg-input-background border border-badge-border">
                  {entry.image_url?<img src={entry.image_url} alt={entry.name} loading="lazy" className="w-full h-full object-cover"/>:<div className="w-full h-full flex items-center justify-center flex-col gap-1 text-xs opacity-60"><img src="/image-placeholder.svg" alt="" className="w-12"/>No image</div>}
                </div>
                <div className="flex-1 min-w-[120px] flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-badge-border bg-badge-background px-2 py-1 text-xs font-medium break-all flex items-center gap-1"><Hash size={14}/>{entry.serial_number}</span>
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${entry.status==="published"?"bg-black text-white":"border border-badge-border bg-input-background"}`}>{entry.status==="published"?"Published":"Draft"}</span>
                    {recentId===entry.id&&<span className="rounded-full px-3 py-1 text-xs font-medium border border-badge-border bg-input-background">Just saved</span>}
                  </div>
                  <h2 className="text-2xl font-medium break-words leading-tight">{entry.name}</h2>
                  {entry.description&&<p className="text-sm text-gray-600 break-words whitespace-pre-wrap">{entry.description}</p>}
                  <div className="flex flex-wrap gap-1">
                    {Object.values(entry.tags.reduce<Record<string,{icon:string;names:string[]}>>((acc,tag)=>{const key=tag.group.icon;(acc[key]??={icon:key,names:[]}).names.push(tag.name);return acc;},{})).map((group,idx)=><span key={idx} className="flex gap-1 items-start rounded-2xl border border-badge-border bg-badge-background px-2 py-1 text-xs min-w-0"><span className="shrink-0">{getTagGroupIcon(group.icon)}</span><span className="break-words">{group.names.join(" · ")}</span></span>)}
                  </div>
                </div>
              </div>
              <div className="mt-auto flex justify-between items-center gap-2 border-t border-badge-border pt-2 flex-wrap">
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
      {totalCount!==null&&<p className="text-xs opacity-70 py-1" role="status">{loading?`Loading page ${page} of ${totalPages} · ${totalCount} entries`:`${totalCount} entries · Page ${Math.min(page,totalPages??1)} of ${totalPages??1}`}</p>}
      {typeof totalPages === "number" && totalPages > 1 && (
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
