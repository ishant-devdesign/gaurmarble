"use client";

import { useEffect, useMemo, useState } from "react";
import FiltersBar from "./FiltersBar";
import PublicEntryPreview from "./PublicEntryPreview";
import PublicEntrySkeleton from "./PublicEntrySkeleton";

type Tag = {
  id: string;
  name: string;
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
  const [entries, setEntries] = useState<CatalogueEntry[]>([]);
  const [tagGroups, setTagGroups] = useState<TagGroup[]>([]);
  const [searchInput, setSearchInput] = useState("");

  const [draftFilters, setDraftFilters] = useState<FiltersState>({
    tagIds: [],
  });

  const [appliedFilters, setAppliedFilters] = useState<FiltersState>({
    tagIds: [],
  });

  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [hasFetchedOnce, setHasFetchedOnce] = useState(false); // ✅ NEW

  /* ------------------------------
     Admin-style search parsing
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
     Load tags
  ------------------------------- */
  useEffect(() => {
    async function loadTags() {
      const res = await fetch("/api/tags/list");
      const data = await res.json();
      setTagGroups(data.groups ?? []);
    }

    loadTags();
  }, []);

  /* ------------------------------
     Fetch entries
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

    if (appliedFilters.tagIds.length > 0) {
      params.set("tagIds", appliedFilters.tagIds.join(","));
    }

    const res = await fetch(`/api/catalogue/list?${params.toString()}`);
    const json = await res.json();

    const newEntries: CatalogueEntry[] = json.entries ?? [];

    setEntries((prev) => (reset ? newEntries : [...prev, ...newEntries]));
    setHasMore(newEntries.length === PAGE_SIZE);
    setOffset((prev) => (reset ? PAGE_SIZE : prev + PAGE_SIZE));
    setHasFetchedOnce(true); // ✅ IMPORTANT
    setLoading(false);
  }

  /* ------------------------------
     Reset on search/filter change
  ------------------------------- */
  const queryKey = useMemo(
    () => JSON.stringify({ searchInput, appliedFilters }),
    [searchInput, appliedFilters]
  );

  useEffect(() => {
    setEntries([]);
    setOffset(0);
    setHasMore(true);
    setHasFetchedOnce(false);
    fetchEntries(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-3 w-full">
      <FiltersBar
        tagGroups={tagGroups}
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        draftFilters={draftFilters}
        setDraftFilters={setDraftFilters}
        appliedFilters={appliedFilters}
        setAppliedFilters={setAppliedFilters}
      />

      {/* EMPTY STATE (only after first fetch) */}
      {!loading && hasFetchedOnce && entries.length === 0 && (
        <div className="text-center text-muted py-24">
          <div className="text-2xl font-medium">No stones found</div>
          <div className="opacity-70 mt-1">
            Try adjusting your search or filters
          </div>
        </div>
      )}

      {/* GRID */}
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {/* Skeletons for initial load */}
        {!hasFetchedOnce &&
          Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <PublicEntrySkeleton key={i} />
          ))}

        {entries.map((entry) => (
          <PublicEntryPreview key={entry.id} entry={entry} />
        ))}
      </div>

      {/* LOAD MORE */}
      {hasMore && hasFetchedOnce && (
        <div className="flex justify-center">
          <button
            onClick={() => fetchEntries()}
            disabled={loading}
            className="rounded-full px-8 py-3 border border-input-border bg-input-background hover:bg-badge-background transition disabled:opacity-50"
          >
            {loading ? "Loading…" : "Load more entries"}
          </button>
        </div>
      )}
    </div>
  );
}
