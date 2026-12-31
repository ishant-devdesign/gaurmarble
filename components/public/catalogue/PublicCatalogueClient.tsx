"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import FiltersBar from "./FiltersBar";
import PublicEntryPreview from "./PublicEntryPreview";
import PublicEntrySkeleton from "./PublicEntrySkeleton";
import QuoteShortlist, { type ShortlistItem } from "./QuoteShortlist";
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

type FiltersState = {
  tagIds: string[];
};

export default function PublicCatalogueClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [entries, setEntries] = useState<CatalogueEntry[]>([]);
  const [shortlist, setShortlist] = useState<ShortlistItem[]>([]);
  const [loadedShortlist, setLoadedShortlist] = useState(false);
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("gaur-stone-shortlist-v1") || "[]");
      if (Array.isArray(stored)) {
        const seen = new Set<string>();
        setShortlist(stored.filter(item => item && typeof item.id === "string" &&
          /^[0-9a-f-]{36}$/i.test(item.id) && !seen.has(item.id) && seen.add(item.id) &&
          typeof item.name === "string" && typeof item.serial_number === "string")
          .slice(0, MAX_QUOTE_ITEMS).map(item => ({ id: item.id, name: item.name.slice(0, 200), serial_number: item.serial_number.slice(0, 100), quantity: typeof item.quantity === "string" ? item.quantity.slice(0,120) : "", notes: typeof item.notes === "string" ? item.notes.slice(0,300) : "" })));
      }
    } catch { /* storage unavailable */ }
    setLoadedShortlist(true);
  }, []);
  useEffect(() => {
    if (loadedShortlist) try { localStorage.setItem("gaur-stone-shortlist-v1", JSON.stringify(shortlist)); } catch { /* storage unavailable */ }
  }, [shortlist, loadedShortlist]);
  const [shortlistNotice, setShortlistNotice] = useState("");
  function toggleShortlist(entry: CatalogueEntry) {
    if (shortlist.some(item => item.id === entry.id)) {
      setShortlist(previous => previous.filter(item => item.id !== entry.id));
      setShortlistNotice("Stone removed from shortlist.");
    } else if (shortlist.length < MAX_QUOTE_ITEMS) {
      setShortlist(previous => [...previous, { id: entry.id, name: entry.name, serial_number: entry.serial_number }]);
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

  const [offset, setOffset] = useState(0);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [hasFetchedOnce, setHasFetchedOnce] = useState(false);
  const [loading, setLoading] = useState(false);

  const didInitFromUrl = useRef(false);

  /* ------------------------------
     Load tags
  ------------------------------- */
  useEffect(() => {
    fetch("/api/tags/list")
      .then((r) => r.json())
      .then((d) => setTagGroups(d.groups ?? []));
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

    router.replace(`/catalogue?${params.toString()}`, { scroll: false });
  }, [searchInput, appliedFilters, tagIdToSlug, router]);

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
  async function fetchEntries(reset = false) {
    if (loading) return;
    setLoading(true);

    const { q, mode } = parseSearch();
    const params = new URLSearchParams();

    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(reset ? 0 : offset));

    if (q) {
      params.set("q", q);
      params.set("mode", mode);
    }

    if (appliedFilters.tagIds.length) {
      const slugs = appliedFilters.tagIds
        .map((id) => tagIdToSlug.get(id))
        .filter(Boolean);
      params.set("tags", slugs.join(","));
    }

    const res = await fetch(`/api/catalogue/list?${params.toString()}`);

    if (!res.ok) {
      console.error("Catalogue fetch failed");
      setLoading(false);
      return;
    }

    const json = await res.json();
    const newEntries = Array.isArray(json.entries) ? json.entries : [];

    setEntries((prev) => (reset ? newEntries : [...prev, ...newEntries]));

    setOffset((prev) => (reset ? PAGE_SIZE : prev + PAGE_SIZE));
    setHasMore(newEntries.length === PAGE_SIZE);
    setTotalCount(typeof json.total === "number" ? json.total : null);
    setHasFetchedOnce(true);
    setLoading(false);
  }

  /* ------------------------------
     Reset on filter/search change
  ------------------------------- */
  useEffect(() => {
    setEntries([]);
    setOffset(0);
    setHasMore(true);
    setHasFetchedOnce(false);
    setTotalCount(null);
    fetchEntries(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-3 w-full">
      <QuoteShortlist items={shortlist} setItems={setShortlist} />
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

      {!loading && hasFetchedOnce && entries.length === 0 && (
        <div className="text-center py-24">
          <div className="text-2xl font-medium">No stones found</div>
          <div className="opacity-70">Try adjusting your search or filters</div>
        </div>
      )}

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {/* Initial load skeletons */}
        {!hasFetchedOnce &&
          Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <PublicEntrySkeleton key={`init-${i}`} />
          ))}

        {/* Real entries */}
        {entries.map((entry) => (
          <PublicEntryPreview key={entry.id} entry={entry} shortlisted={shortlist.some(item => item.id === entry.id)} onShortlist={() => toggleShortlist(entry)} />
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

      {hasMore && hasFetchedOnce && !loading && (
        <div className="flex justify-center">
          <button
            onClick={() => fetchEntries()}
            className="rounded-full px-8 py-3 bg-card-background"
          >
            Load more entries
          </button>
        </div>
      )}
    </div>
  );
}
