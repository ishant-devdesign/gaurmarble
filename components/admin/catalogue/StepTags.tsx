"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Plus, X, Search, ChevronDown } from "lucide-react";
import { getTagGroupIcon } from "@/lib/constants/icons";
import { useAlert } from "@/components/ui/AlertProvider";
import { requiredGroupLabel, orderEntryTagGroups, missingRequiredGroups } from "@/lib/admin/required-tags";

type Tag = {
  id: string;
  name: string;
};

export type TagGroup = {
  id: string;
  name: string;
  icon: string;
  slug?: string;
  is_system?: boolean;
  tags: Tag[];
};

type StepTagsProps = {
  groups: TagGroup[];
  selectedTagIds: string[];
  onToggleTag: (tagId: string) => void;
  onCreateTag?: (groupId: string, tag: Tag) => void;
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function StepTags({
  groups,
  selectedTagIds,
  onToggleTag,
  onCreateTag,
}: StepTagsProps) {
  // Keep a local copy of groups so we can optimistically append/create tags in UI.
  // Also update it when parent prop changes.
  const [localGroups, setLocalGroups] = useState<TagGroup[]>(groups ?? []);
  useEffect(() => setLocalGroups(groups ?? []), [groups]);
  const showAlert = useAlert();
  const [filter,setFilter]=useState("");
  const [showOptional,setShowOptional]=useState(false);

  /* New tag state per-group */
  const [creatingTagGroupId, setCreatingTagGroupId] = useState<string | null>(
    null
  );
  const [newTagName, setNewTagName] = useState("");
  const newTagRef = useRef<HTMLDivElement | null>(null);

  // Outside click to cancel new tag input
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        creatingTagGroupId &&
        newTagRef.current &&
        !newTagRef.current.contains(e.target as Node)
      ) {
        cancelNewTag();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [creatingTagGroupId]);

  function cancelNewTag() {
    setCreatingTagGroupId(null);
    setNewTagName("");
  }

  async function saveNewTag(groupId: string) {
    const name = newTagName.trim();
    if (!name) return;

    // create a temporary id so UI can show it immediately
    const tempId = `temp-${Date.now()}`;

    // Optimistically add tag to localGroups
    setLocalGroups((prev) =>
      prev.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              tags: [...g.tags, { id: tempId, name }],
            }
      )
    );

    // hide the input immediately
    cancelNewTag();

    try {
      const res = await fetch("/api/admin/tags/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group_id: groupId,
          name,
          slug: slugify(name),
        }),
      });

      if (!res.ok) {
        // remove temp tag on error
        setLocalGroups((prev) =>
          prev.map((g) =>
            g.id !== groupId
              ? g
              : { ...g, tags: g.tags.filter((t) => t.id !== tempId) }
          )
        );
        const data = await res.json().catch(() => ({}));
        showAlert(data?.error ?? "Failed to create tag", "error");
        return;
      }

      const data = await res.json();
      // Expect server to return something like { tag: { id, name, slug, ... } }
      const createdTag: Tag = data.tag ?? data;

      // Replace temp id with real id in localGroups
      setLocalGroups((prev) =>
        prev.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                tags: g.tags.map((t) =>
                  t.id === tempId
                    ? { id: createdTag.id, name: createdTag.name }
                    : t
                ),
              }
        )
      );

      // Allow parent to know about created tag (optional)
      if (typeof onCreateTag === "function") {
        onCreateTag(groupId, createdTag);
      }
    } catch (err) {
      // network or unexpected error
      setLocalGroups((prev) =>
        prev.map((g) =>
          g.id !== groupId
            ? g
            : { ...g, tags: g.tags.filter((t) => t.id !== tempId) }
        )
      );
      showAlert("Failed to create tag (network error)", "error");
      console.error(err);
    }
  }

  const ordered=orderEntryTagGroups(localGroups);
  const missing=missingRequiredGroups(localGroups,selectedTagIds);
  const normalizedFilter=filter.trim().toLowerCase();
  const visibleGroups=ordered.map(group=>({
    ...group,
    tags:!normalizedFilter||group.name.toLowerCase().includes(normalizedFilter)?group.tags:group.tags.filter(tag=>tag.name.toLowerCase().includes(normalizedFilter)),
  })).filter(group=>!normalizedFilter||group.tags.length||group.name.toLowerCase().includes(normalizedFilter));
  const optionalCount=ordered.filter(group=>!requiredGroupLabel(group)).length;
  return (
    <div className="flex flex-col gap-4 lg:gap-6 bg-card-background rounded-3xl min-w-0">
      <div>
        <div className="text-3xl md:text-7xl font-light py-1">Entry Tags</div>
        <p className="text-base text-neutral-700">Required details: {4-missing.length} of 4 selected</p>
        <p className="text-sm text-neutral-600">Choose the correct stone type, colour, finish and thickness from the actual stock details.</p>
      </div>
      <label className="relative block">
        <span className="sr-only">Search available tags</span>
        <Search size={18} className="pointer-events-none absolute left-3 top-4 text-neutral-500"/>
        <input value={filter} onChange={event=>setFilter(event.target.value)} placeholder="Search available tags" type="search" className="w-full min-h-12 rounded-2xl border border-input-border bg-input-background pl-10 pr-3 text-base focus-visible:ring-2 focus-visible:ring-accent"/>
      </label>
      {!!optionalCount&&!normalizedFilter&&<button type="button" aria-expanded={showOptional} className="lg:hidden inline-flex min-h-12 items-center justify-between gap-2 rounded-2xl border border-badge-border px-3 py-2 text-base font-medium" onClick={()=>setShowOptional(v=>!v)}>{showOptional?"Hide":"Show"} optional tag groups ({optionalCount})<ChevronDown size={18} className={showOptional?"rotate-180":""}/></button>}
      {!visibleGroups.length&&<p role="status" className="text-sm text-neutral-600">No matching tags. Clear search to view every group.</p>}
      {visibleGroups.map((group) => {
        const required=requiredGroupLabel(group);
        const selectedCount=localGroups.find(item=>item.id===group.id)?.tags.filter(tag=>selectedTagIds.includes(tag.id)).length??0;
        const showOnPhone=!!required||showOptional||!!normalizedFilter||selectedCount>0||creatingTagGroupId===group.id;
        return (
        <section key={group.id} aria-label={group.name} className={`min-w-0 flex-col gap-2 border-b border-badge-border pb-3 ${showOnPhone?"flex":"hidden lg:flex"}`}>
          {/* Group header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base lg:text-xl font-medium py-1">
              {getTagGroupIcon(group.icon)}
              <span>{group.name}</span>
            </div>
            {required?<span className={`rounded-full px-3 py-1 text-xs font-medium ${selectedCount?"bg-black text-white":"border border-badge-border bg-input-background text-neutral-700"}`}>{selectedCount?"Selected":"Required"}</span>:selectedCount>0?<span className="text-xs text-neutral-600">{selectedCount} selected</span>:null}
          </div>

          {/* Tags */}
          <div className="flex flex-wrap gap-2">
            {group.tags.map((tag) => {
              const active = selectedTagIds.includes(tag.id);

              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={active}
                  disabled={tag.id.startsWith("temp-")}
                  onClick={() => onToggleTag(tag.id)}
                  className={`
                    rounded-full
                    border
                    bg-badge-background
                    border-badge-border
                    min-h-11 px-2 py-2
                    text-base lg:text-sm
                    transition
                    focus-visible:ring-2 focus-visible:ring-accent
                    max-w-full
                    ${
                      active
                        ? "bg-foreground text-background"
                        : "hover:bg-gray-200"
                    }
                  `}
                >
                  <div className="flex items-center justify-center gap-1 px-1">
                    {active && <Check className="h-4 w-4 shrink-0" />}
                    <span className="break-words">{tag.name}</span>
                  </div>
                </button>
              );
            })}

            {/* New tag UI (toggle) */}
            {creatingTagGroupId === group.id ? (
              <div ref={newTagRef} className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                <input
                  value={newTagName}
                  autoFocus aria-label={`New ${group.name} tag name`}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveNewTag(group.id);
                    if (e.key === "Escape") cancelNewTag();
                  }}
                  className="min-w-0 max-w-full min-h-11 px-3 py-2 text-base rounded-full bg-badge-background border border-badge-border outline-none"
                />
                <button
                  type="button" aria-label={`Save new ${group.name} tag`} onClick={() => saveNewTag(group.id)}
                  className="h-11 aspect-square rounded-full bg-badge-background hover:bg-badge-border border border-badge-border flex items-center justify-center"
                >
                  <Check size={14} />
                </button>
                <button
                  type="button" aria-label="Cancel new tag" onClick={cancelNewTag}
                  className="h-11 aspect-square rounded-full bg-badge-background hover:bg-badge-border border border-badge-border flex items-center justify-center"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setCreatingTagGroupId(group.id);
                  setNewTagName("");
                }}
                type="button" aria-label={`Add ${group.name} tag`}
                className="min-h-11 rounded-full px-3 bg-badge-background hover:bg-badge-border border border-badge-border flex items-center justify-center gap-1 text-sm focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Plus size={16} /> Add tag
              </button>
            )}
          </div>
        </section>
      );})}
    </div>
  );
}
