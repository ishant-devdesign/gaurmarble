"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import revealStyles from "@/components/ui/skeleton/Skeleton.module.css";
import FiltersBar from "./FiltersBar";
import PublicEntryPreview from "./PublicEntryPreview";
import PublicEntrySkeleton from "./PublicEntrySkeleton";
import QuoteShortlist, { SHORTLIST_TRIGGER_ID, type ShortlistItem } from "./QuoteShortlist";
import { trackAnalytics } from "@/lib/analytics/events";
import { MAX_QUOTE_ITEMS } from "@/lib/inquiry/validation";

type Tag = {
  id: string;
  name: string;
  slug: string;
};

type TagGroup = {
  id: string;
  name: string;
  icon: string;
  is_system: boolean;
  tags: Tag[];
};

type TagShape = {
  id: string;
  name: string;
  group: {
    icon: string;
    name: string;
  };
};

type CatalogueEntry = {
  id: string;
  serial_number: string;
  name: string;
  description: string | null;
  image_url: string | null;
  tags: TagShape[];
};

const PAGE_SIZE = 6;
function approvedShortlistImage(url:unknown):string|null{
  if(typeof url!=="string"||url.length>2048)return null;
  try{const parsed=new URL(url,window.location.origin);return (parsed.origin===window.location.origin||parsed.hostname==="afbsvfbbbllhvtskrpus.supabase.co"&&parsed.protocol==="https:"&&parsed.pathname.startsWith("/storage/v1/object/public/"))?parsed.href:null;}catch{return null;}
}
type Flight={key:number;url:string;from:DOMRect;to:DOMRect};

type FiltersState = {
  tagIds: string[];
};

export default function PublicCatalogueClient({initialPage=null,preselect=null,preselectRequested=false}:{initialPage?:{entries:CatalogueEntry[];total:number}|null;preselect?:CatalogueEntry|null;preselectRequested?:boolean}) {
  const searchParams = useSearchParams();

  const [entries, setEntries] = useState<CatalogueEntry[]>(initialPage?.entries??[]);
  const [shortlist, setShortlist] = useState<ShortlistItem[]>([]);
  const [loadedShortlist, setLoadedShortlist] = useState(false);
  const [initialDrawer,setInitialDrawer]=useState(false);
  const [requestedItem,setRequestedItem]=useState<ShortlistItem|null>(null);
  const [selectionWarning,setSelectionWarning]=useState("");
  useEffect(() => {
    let items:ShortlistItem[]=[];
    try {
      const stored = JSON.parse(localStorage.getItem("gaur-stone-shortlist-v1") || "[]");
      if (Array.isArray(stored)) {
        const seen = new Set<string>();
        items=stored.filter(item => item && typeof item.id === "string" &&
          /^[0-9a-f-]{36}$/i.test(item.id) && !seen.has(item.id) && seen.add(item.id) &&
          typeof item.name === "string" && typeof item.serial_number === "string")
          .slice(0, MAX_QUOTE_ITEMS).map(item => ({ id: item.id, name: item.name.slice(0, 200), serial_number: item.serial_number.slice(0, 100), quantity: typeof item.quantity === "string" ? item.quantity.slice(0,120) : "", notes: typeof item.notes === "string" ? item.notes.slice(0,300) : "", image_url:approvedShortlistImage(item.image_url), details:Array.isArray(item.details)?item.details.filter((tag:unknown)=>typeof tag==="string").slice(0,12).map((tag:string)=>tag.slice(0,100)):[] }));
      }
    } catch { /* storage unavailable */ }
    if(preselectRequested){
      if(preselect){
        const incoming={id:preselect.id,name:preselect.name,serial_number:preselect.serial_number,image_url:approvedShortlistImage(preselect.image_url),details:preselect.tags.map(tag=>tag.name).slice(0,12)};
        if(!items.some(item=>item.id===preselect.id)){
          if(items.length<MAX_QUOTE_ITEMS){items.push(incoming);trackAnalytics("shortlist_add",{item_type:"stone"});}
          else setRequestedItem(incoming);
        }
      }else setSelectionWarning("The requested stone is no longer available. Existing selections are unchanged; choose another stone from the catalogue.");
      setInitialDrawer(true);
      const url=new URL(window.location.href);url.searchParams.delete("stone");
      window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
    }
    setShortlist(items);
    setLoadedShortlist(true);
  }, [preselect,preselectRequested]);
  useEffect(() => {
    if (loadedShortlist) try { localStorage.setItem("gaur-stone-shortlist-v1", JSON.stringify(shortlist)); } catch { /* storage unavailable */ }
  }, [shortlist, loadedShortlist]);
  const [shortlistNotice, setShortlistNotice] = useState("");
  const [flights,setFlights]=useState<Flight[]>([]);
  const nextFlight=useRef(0);
  const reduceMotion=useReducedMotion();
  function toggleShortlist(entry: CatalogueEntry,event:React.MouseEvent<HTMLButtonElement>) {
    if (shortlist.some(item => item.id === entry.id)) {
      setShortlist(previous => previous.filter(item => item.id !== entry.id));
      setShortlistNotice("Stone removed from shortlist.");
    } else if (shortlist.length < MAX_QUOTE_ITEMS) {
      const url=approvedShortlistImage(entry.image_url);
      setShortlist(previous => previous.some(item=>item.id===entry.id)||previous.length>=MAX_QUOTE_ITEMS?previous:[...previous,{id:entry.id,name:entry.name,serial_number:entry.serial_number,image_url:url,details:entry.tags.map(tag=>tag.name).slice(0,12)}]);
      const image=event.currentTarget.closest("[data-public-stone]")?.querySelector("img");
      const button=document.getElementById(SHORTLIST_TRIGGER_ID);
      if(!reduceMotion&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches&&url&&image&&button){
        const from=image.getBoundingClientRect(),to=button.getBoundingClientRect();
        if(from.width>0&&to.width>0)setFlights(old=>[...old.slice(-3),{key:++nextFlight.current,url,from,to}]);
      }
      trackAnalytics("shortlist_add", { item_type: "stone" });
      setShortlistNotice("Stone added to shortlist.");
    } else setShortlistNotice("Shortlist is full. Remove a stone first.");
  }
  const [tagGroups, setTagGroups] = useState<TagGroup[]>([]);
  const [searchInput, setSearchInput] = useState(searchParams.get("q") ?? "");

  const [draftFilters, setDraftFilters] = useState<FiltersState>({
    tagIds: [],
  });
  const [appliedFilters, setAppliedFilters] = useState<FiltersState>({
    tagIds: [],
  });

  const [offset, setOffset] = useState(initialPage?.entries.length??0);
  const [totalCount, setTotalCount] = useState<number | null>(initialPage?.total??null);
  const [hasMore, setHasMore] = useState(initialPage?initialPage.entries.length<initialPage.total:true);
  const [hasFetchedOnce, setHasFetchedOnce] = useState(!!initialPage);
  const [loading, setLoading] = useState(!initialPage);
  const initialQuery = useRef(initialPage ? JSON.stringify({searchInput:"",tagIds:[]}) : null);
  const [loadError,setLoadError]=useState("");
  const activeRequest=useRef<AbortController|null>(null);
  const generation=useRef(0);

  const didInitFromUrl = useRef(false);

  /* ------------------------------
     Load tags
  ------------------------------- */
  useEffect(() => {
    fetch("/api/tags/list")
      .then((r) => r.ok?r.json():null)
      .then((d) => setTagGroups(d?.groups ?? []))
      .catch(()=>setTagGroups([]));
  }, []);

  /* ------------------------------
     Slug ↔ ID maps
  ------------------------------- */
  const tagSlugToId = useMemo(() => {
    const map = new Map<string, string>();
    tagGroups.forEach((g) => g.tags.forEach((t) => map.set(t.slug, t.id)));
    return map;
  }, [tagGroups]);

  const tagIdToSlug = useMemo(() => {
    const map = new Map<string, string>();
    tagGroups.forEach((g) => g.tags.forEach((t) => map.set(t.id, t.slug)));
    return map;
  }, [tagGroups]);

  /* ------------------------------
     Init filters from URL (once)
  ------------------------------- */
  useEffect(() => {
    if (didInitFromUrl.current) return;
    if (!tagGroups.length) return;

    const tagParam = searchParams.get("tags");
    if (tagParam) {
      const ids = tagParam
        .split(",")
        .map((slug) => tagSlugToId.get(slug))
        .filter(Boolean) as string[];

      setDraftFilters({ tagIds: ids });
      setAppliedFilters({ tagIds: ids });
    }

    didInitFromUrl.current = true;
  }, [searchParams, tagGroups, tagSlugToId]);

  /* ------------------------------
     Search parsing
  ------------------------------- */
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

  /* ------------------------------
     URL sync (NO pagination)
  ------------------------------- */
  useEffect(() => {
    if (!didInitFromUrl.current) return;

    const params = new URLSearchParams();

    if (searchInput.trim()) params.set("q", searchInput.trim());

    const slugs = appliedFilters.tagIds
      .map((id) => tagIdToSlug.get(id))
      .filter(Boolean);

    if (slugs.length) params.set("tags", slugs.join(","));

    const query=params.toString();
    window.history.replaceState(window.history.state,"",query?`/catalogue?${query}`:"/catalogue");
  }, [searchInput, appliedFilters, tagIdToSlug]);

  /* ------------------------------
     Reset key (filters + search)
  ------------------------------- */
  const queryKey = useMemo(
    () => JSON.stringify({ searchInput, tagIds: appliedFilters.tagIds }),
    [searchInput, appliedFilters.tagIds]
  );

  /* ------------------------------
     Fetch entries (OFFSET)
  ------------------------------- */
  async function fetchEntries(reset=false){
    if(!reset&&activeRequest.current)return;
    activeRequest.current?.abort();
    const controller=new AbortController();activeRequest.current=controller;
    const requestId=++generation.current;
    setLoading(true);setLoadError("");
    const {q,mode}=parseSearch();
    const start=reset?0:offset;
    const params=new URLSearchParams({limit:String(PAGE_SIZE),offset:String(start)});
    if(q){params.set("q",q);params.set("mode",mode);}
    const slugs=appliedFilters.tagIds.map(id=>tagIdToSlug.get(id)).filter(Boolean);
    if(slugs.length)params.set("tags",slugs.join(","));
    try{
      const res=await fetch(`/api/catalogue/list?${params.toString()}`,{signal:controller.signal});
      if(!res.ok)throw new Error("Unable to load catalogue.");
      const json=await res.json();
      if(requestId!==generation.current)return;
      const next:CatalogueEntry[]=Array.isArray(json.entries)?json.entries:[];
      setEntries(previous=>reset?next:[...previous,...next.filter(row=>!previous.some(old=>old.id===row.id))]);
      setOffset(start+next.length);
      setTotalCount(typeof json.total==="number"?json.total:null);
      setHasMore(typeof json.total==="number"?start+next.length<json.total:next.length===PAGE_SIZE);
      setHasFetchedOnce(true);
    }catch(error){
      if(requestId===generation.current&&!controller.signal.aborted){setLoadError("The catalogue is temporarily unavailable. Please retry.");setHasFetchedOnce(true);}
    }finally{
      if(requestId===generation.current){activeRequest.current=null;setLoading(false);}
    }
  }
  useEffect(()=>{
    if(initialQuery.current===queryKey)return;
    initialQuery.current=null;
    activeRequest.current?.abort();activeRequest.current=null;++generation.current;
    setEntries([]);setOffset(0);setHasMore(true);setHasFetchedOnce(false);setTotalCount(null);
    setLoadError("");setLoading(true);
    const timeout=setTimeout(()=>void fetchEntries(true),160);
    return()=>{clearTimeout(timeout);activeRequest.current?.abort();activeRequest.current=null;++generation.current;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[queryKey]);

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-3 w-full">
      <QuoteShortlist items={shortlist} setItems={setShortlist} openOnMount={initialDrawer} requestedItem={requestedItem} selectionWarning={selectionWarning}
        onDismissRequest={()=>{setRequestedItem(null);setSelectionWarning("");}}
        onAddRequested={()=>{if(!requestedItem||shortlist.length>=MAX_QUOTE_ITEMS)return;setShortlist(old=>old.length<MAX_QUOTE_ITEMS&&!old.some(item=>item.id===requestedItem.id)?[...old,requestedItem]:old);setRequestedItem(null);trackAnalytics("shortlist_add",{item_type:"stone"});}} />
      {flights.length>0&&createPortal(flights.map(({key,url,from,to})=><motion.img key={key} src={url} alt="" aria-hidden="true" data-shortlist-flight className="fixed pointer-events-none rounded-3xl shadow-xl object-cover origin-center z-[60]" style={{top:from.top,left:from.left,width:from.width,height:from.height}} initial={{x:0,y:0,scale:1,opacity:.95}} animate={{x:[0,(to.left+to.width/2-from.left-from.width/2)*.55,to.left+to.width/2-from.left-from.width/2],y:[0,(to.top+to.height/2-from.top-from.height/2)*.55-55,to.top+to.height/2-from.top-from.height/2],scale:[1,.32,.08],rotate:[0,-5,0],opacity:[.95,.9,0]}} transition={{duration:.68,ease:[.22,1,.36,1],times:[0,.56,1]}} onAnimationComplete={()=>setFlights(old=>old.filter(flight=>flight.key!==key))}/>),document.body)}
      <p role="status" className="sr-only">{shortlistNotice}</p>
      <FiltersBar
        tagGroups={tagGroups}
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        draftFilters={draftFilters}
        setDraftFilters={setDraftFilters}
        appliedFilters={appliedFilters}
        setAppliedFilters={setAppliedFilters}
      />

      {loadError&&<div role="alert" className="text-center rounded-3xl border border-badge-border bg-card-background p-6">{loadError} <button type="button" onClick={()=>void fetchEntries(!entries.length)} className="rounded-full border px-4 py-2">Retry</button></div>}
      {!loading && !loadError && hasFetchedOnce && entries.length === 0 && (
        <div className="text-center py-24">
          <div className="text-2xl font-medium">No stones found</div>
          <div className="opacity-70">Try adjusting your search or filters</div>
        </div>
      )}

      <div aria-busy={loading} className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {loading&&<span className="sr-only" role="status">Loading stones</span>}
        {/* Initial load skeletons */}
        {!hasFetchedOnce && !loadError &&
          Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <PublicEntrySkeleton key={`init-${i}`} />
          ))}

        {/* Real entries */}
        {entries.map((entry,index) => (
          <div key={entry.id} className={`${revealStyles.reveal} h-full min-w-0`} style={{animationDelay:`${Math.min(index,5)*20}ms`}}><PublicEntryPreview entry={entry} shortlisted={shortlist.some(item => item.id === entry.id)} onShortlist={event => toggleShortlist(entry,event)} /></div>
        ))}

        {/* Load-more skeletons */}
        {loading &&
          hasFetchedOnce &&
          Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <PublicEntrySkeleton key={`load-${i}`} />
          ))}
      </div>

      {totalCount !== null && hasFetchedOnce && (
        <div className="text-sm opacity-70 px-1">
          Showing {entries.length} of {totalCount} stones
        </div>
      )}

      {hasMore && hasFetchedOnce && !loadError && (
        <div className="flex justify-center">
          <button
            onClick={() => fetchEntries()}
            disabled={loading}
            className="rounded-full px-8 py-3 bg-card-background disabled:opacity-50"
          >
            {loading?"Loading stones…":"Load more entries"}
          </button>
        </div>
      )}
    </div>
  );
}
