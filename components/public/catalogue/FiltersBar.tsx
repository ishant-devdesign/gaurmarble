"use client";

import { Check } from "lucide-react";
import { getTagGroupIcon } from "@/lib/constants/icons";
import { useEffect, useRef, useState } from "react";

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

type FiltersState = {
  tagIds: string[];
};

type Props = {
  tagGroups: TagGroup[];
  searchInput: string;
  onSearchChange: (v: string) => void;
  draftFilters: FiltersState;
  setDraftFilters: (v: FiltersState) => void;
  appliedFilters: FiltersState;
  setAppliedFilters: (v: FiltersState) => void;
};

export default function FiltersBar({
  tagGroups,
  searchInput,
  onSearchChange,
  draftFilters,
  setDraftFilters,
  appliedFilters,
  setAppliedFilters,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);

  const activeFilterCount = appliedFilters.tagIds.length;
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  function toggleTag(tagId: string) {
    setDraftFilters({
      tagIds: draftFilters.tagIds.includes(tagId)
        ? draftFilters.tagIds.filter((id) => id !== tagId)
        : [...draftFilters.tagIds, tagId],
    });
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;

      if (
        isOpen &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  function applyFilters() {
    setAppliedFilters(draftFilters);
    setIsOpen(false);
  }

  function clearFilters() {
    const empty = { tagIds: [] };
    setDraftFilters(empty);
    setAppliedFilters(empty);
    setIsOpen(false);
  }

  return (
    <div className="flex items-center gap-2 bg-white p-2 rounded-full max-w-2xl mx-auto w-full sticky top-22 lg:top-26 z-40">
      {/* FILTER BUTTON */}
      <button
        ref={buttonRef}
        onClick={() => setIsOpen((v) => !v)}
        className="text-lg p-1 h-12 rounded-full bg-card-background border border-input-border hover:bg-input-background flex items-center"
      >
        <span className={`pl-4 ${activeFilterCount ? "pr-2" : "pr-4"}`}>
          Filter
        </span>

        {activeFilterCount > 0 && (
          <span className="min-w-10 h-10 p-2 rounded-full bg-foreground text-background text-sm flex items-center justify-center font-medium">
            {activeFilterCount}
          </span>
        )}
      </button>

      {/* SEARCH */}
      <input
        value={searchInput}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search (#serial or text)"
        className="w-full rounded-full border py-3 px-6 text-lg outline-none border-input-border bg-input-background h-12"
      />

      {/* DROPDOWN */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className="absolute left-0 top-19 w-full z-20 max-w-96 rounded-4xl border bg-card-background border-input-border p-6 shadow-lg"
        >
          <div className="overflow-y-auto space-y-4 max-h-96">
            {tagGroups.map((group) => (
              <div key={group.id}>
                <div className="flex items-center gap-3 text-lg font-medium py-1">
                  {getTagGroupIcon(group.icon)}
                  {group.name}
                </div>

                <div className="flex flex-wrap gap-2">
                  {group.tags.map((tag) => {
                    const active = draftFilters.tagIds.includes(tag.id);

                    return (
                      <button
                        key={tag.id}
                        onClick={() => toggleTag(tag.id)}
                        className={`rounded-full border px-3 py-1 text-sm ${
                          active
                            ? "bg-foreground text-background"
                            : "bg-badge-background border-badge-border"
                        }`}
                      >
                        {active && <Check className="inline h-3 w-3 mr-1" />}
                        {tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-between">
            <button onClick={clearFilters} className="text-sm underline">
              Clear
            </button>
            <button
              onClick={applyFilters}
              className="rounded-full bg-black px-4 py-1 text-sm text-background hover:bg-gray-800"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
