"use client";

import { use, useEffect, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { getTagGroupIcon } from "@/lib/constants/icons";
import { useAlert } from "@/components/ui/AlertProvider";
import { s } from "framer-motion/client";

/* --- types (same shape you used) --- */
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

type StepTagsProps = {
  groups: TagGroup[]; // incoming groups from parent
  selectedTagIds: string[];
  onToggleTag: (tagId: string) => void;
  /**
   * Optional: parent can receive created tag events (groupId, tag)
   * If parent doesn't provide this, component still updates locally.
   */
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

  return (
    <div className="flex flex-col gap-6 bg-card-background h-fit overflow-y-auto rounded-3xl">
      <div className="text-5xl md:text-7xl font-light py-1">Entry Tags</div>
      {localGroups.map((group) => (
        <div key={group.id} className="flex flex-col gap-1">
          {/* Group header */}
          <div className="flex items-center gap-3 text-xl font-medium py-1">
            {getTagGroupIcon(group.icon)}
            <span>{group.name}</span>
          </div>

          {/* Tags */}
          <div className="flex flex-wrap gap-1">
            {group.tags.map((tag) => {
              const active = selectedTagIds.includes(tag.id);

              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => onToggleTag(tag.id)}
                  className={`
                    rounded-full
                    border
                    bg-badge-background
                    border-badge-border
                    p-1
                    text-sm
                    transition
                    ${
                      active
                        ? "bg-foreground text-background"
                        : "hover:bg-gray-200"
                    }
                  `}
                >
                  <div className="flex items-center justify-center px-2">
                    {active && <Check className="h-4 w-4 mr-1 shrink-0" />}
                    <span>{tag.name}</span>
                  </div>
                </button>
              );
            })}

            {/* New tag UI (toggle) */}
            {creatingTagGroupId === group.id ? (
              <div ref={newTagRef} className="inline-flex items-center gap-1">
                <input
                  value={newTagName}
                  autoFocus
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveNewTag(group.id);
                    if (e.key === "Escape") cancelNewTag();
                  }}
                  className="inline-flex items-center px-3 py-1 h-8 text-md rounded-full bg-badge-background border border-badge-border outline-none"
                />
                <button
                  onClick={() => saveNewTag(group.id)}
                  className="h-8 aspect-square rounded-full bg-badge-background hover:bg-badge-border border border-badge-border flex items-center justify-center"
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={cancelNewTag}
                  className="h-8 aspect-square rounded-full bg-badge-background hover:bg-badge-border border border-badge-border flex items-center justify-center"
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
                className="h-8 aspect-square rounded-full bg-badge-background hover:bg-badge-border border border-badge-border flex items-center justify-center"
              >
                <Plus size={14} />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
