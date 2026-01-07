"use client";

import { useEffect, useRef, useState } from "react";
import { MoreVertical, Check, X, Save, Cross, Plus } from "lucide-react";
import { getTagGroupIcon, TAG_GROUP_ICON_KEYS } from "@/lib/constants/icons";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAlert } from "@/components/ui/AlertProvider";

type Tag = {
  id: string;
  name: string;
  slug: string;
};

type TagGroup = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  is_system: boolean;
  created_at: string;
  tags: Tag[];
};

function slugify(value?: string) {
  const v = (value ?? "").toString();
  return v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function TagsClient({
  initialGroups,
}: {
  initialGroups: TagGroup[];
}) {
  const [groups, setGroups] = useState<TagGroup[]>(initialGroups);
  const showAlert = useAlert();

  /* -----------------------------
     Group menu
     ----------------------------- */
  const [openMenuGroupId, setOpenMenuGroupId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  /* -----------------------------
     Group edit
     ----------------------------- */
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupNameDraft, setGroupNameDraft] = useState("");
  const [groupIconDraft, setGroupIconDraft] = useState("");

  /* -----------------------------
     New group
     ----------------------------- */
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupIcon, setNewGroupIcon] = useState<string | null>(null);

  /* -----------------------------
     Tag edit
     ----------------------------- */
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editingTagName, setEditingTagName] = useState("");

  /* -----------------------------
     New tag
     ----------------------------- */
  const [creatingTagGroupId, setCreatingTagGroupId] = useState<string | null>(
    null
  );
  const [newTagName, setNewTagName] = useState("");
  const newTagRef = useRef<HTMLDivElement | null>(null);

  /* -----------------------------
     Confirm dialog
     ----------------------------- */
  const [confirm, setConfirm] = useState<{
    open: boolean;
    type?: "tag" | "group";
    tag?: Tag;
    group?: TagGroup;
    tagCount?: number;
    entryCount?: number;
  }>({ open: false });

  /* -----------------------------
     Outside click handling
     ----------------------------- */
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        openMenuGroupId &&
        menuRef.current &&
        !menuRef.current.contains(e.target as Node)
      ) {
        setOpenMenuGroupId(null);
      }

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
  }, [openMenuGroupId, creatingTagGroupId]);

  /* -----------------------------
     Tag rename
     ----------------------------- */
  async function saveTagRename(groupId: string, tag: Tag) {
    const newName = editingTagName.trim();
    if (!newName || newName === tag.name) {
      setEditingTagId(null);
      return;
    }

    const prev = { name: tag.name, slug: tag.slug };

    setGroups((prevGroups) =>
      prevGroups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              tags: g.tags.map((t) =>
                t.id === tag.id
                  ? { ...t, name: newName, slug: slugify(newName) }
                  : t
              ),
            }
      )
    );

    const res = await fetch("/api/admin/tags/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: tag.id,
        name: newName,
        slug: slugify(newName),
      }),
    });

    if (!res.ok) {
      setGroups((prevGroups) =>
        prevGroups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                tags: g.tags.map((t) =>
                  t.id === tag.id ? { ...t, ...prev } : t
                ),
              }
        )
      );
      showAlert("Failed to update tag", "error");
    }

    setEditingTagId(null);
  }

  /* -----------------------------
     Tag delete
     ----------------------------- */
  async function requestDeleteTag(group: TagGroup, tag: Tag) {
    if (group.is_system && group.tags.length <= 1) {
      showAlert("System groups must have at least one tag.", "error");
      return;
    }

    const res = await fetch("/api/admin/tags/impact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tag.id }),
    });

    const data = await res.json();

    setConfirm({
      open: true,
      type: "tag",
      tag,
      group,
      entryCount: data.entryCount ?? 0,
    });
  }

  async function confirmDeleteTag() {
    if (!confirm.tag || !confirm.group) return;

    const { tag, group } = confirm;
    const snapshot = groups;

    setGroups((prev) =>
      prev.map((g) =>
        g.id !== group.id
          ? g
          : { ...g, tags: g.tags.filter((t) => t.id !== tag.id) }
      )
    );

    setConfirm({ open: false });

    const res = await fetch("/api/admin/tags/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tag.id }),
    });

    if (!res.ok) {
      const data = await res.json();

      showAlert(
        data?.error === "Tag in use"
          ? "This tag is used in catalogue entries. Remove it from entries before deleting."
          : "Failed to delete tag.",
        "error"
      );

      setGroups(snapshot);
    }
  }

  /* -----------------------------
     New tag
     ----------------------------- */
  function cancelNewTag() {
    setCreatingTagGroupId(null);
    setNewTagName("");
  }

  async function saveNewTag(groupId: string) {
    const name = newTagName.trim();
    if (!name) return;

    const tempId = `temp-${Date.now()}`;

    // optimistic UI: append temp tag
    setGroups((prev) =>
      prev.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              tags: [...g.tags, { id: tempId, name, slug: slugify(name) }],
            }
      )
    );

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
        // rollback optimistic tag
        setGroups((prev) =>
          prev.map((g) =>
            g.id !== groupId
              ? g
              : { ...g, tags: g.tags.filter((t) => t.id !== tempId) }
          )
        );
        const err = await res.json().catch(() => ({}));
        showAlert(err?.error ?? "Failed to create tag", "error");
        return;
      }

      const data = await res.json().catch(() => ({}));
      // support both shapes: { tag: {...} } or direct tag object
      const created = (data && (data.tag ?? data)) ?? {};

      // determine created id safely
      const createdId = created.id ?? data.id ?? null;
      if (!createdId) {
        // server didn't return id — rollback and notify
        setGroups((prev) =>
          prev.map((g) =>
            g.id !== groupId
              ? g
              : { ...g, tags: g.tags.filter((t) => t.id !== tempId) }
          )
        );
        console.error("create tag response missing id:", data);
        showAlert(
          "Tag created on server but response missing id. Refresh to sync.",
          "error"
        );
        return;
      }

      // determine created name + slug (fallback to the local `name`)
      const createdName = created.name ?? data.name ?? name;
      const createdSlug = created.slug ?? data.slug ?? slugify(createdName);

      // replace temp id with real id
      setGroups((prev) =>
        prev.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                tags: g.tags.map((t) =>
                  t.id === tempId
                    ? { id: createdId, name: createdName, slug: createdSlug }
                    : t
                ),
              }
        )
      );
    } catch (err) {
      // network error or unexpected
      setGroups((prev) =>
        prev.map((g) =>
          g.id !== groupId
            ? g
            : { ...g, tags: g.tags.filter((t) => t.id !== tempId) }
        )
      );
      console.error("Failed to create tag (network):", err);
      showAlert("Failed to create tag (network error)", "error");
    }
  }

  /* -----------------------------
     Group delete
     ----------------------------- */
  async function requestDeleteGroup(group: TagGroup) {
    const res = await fetch("/api/admin/tags/groups/impact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: group.id }),
    });

    const data = await res.json();

    setConfirm({
      open: true,
      type: "group",
      group,
      tagCount: data.tagCount ?? 0,
      entryCount: data.entryCount ?? 0,
    });
  }

  async function confirmDeleteGroup() {
    if (!confirm.group) return;

    const groupId = confirm.group.id;
    const snapshot = groups;

    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setConfirm({ open: false });

    const res = await fetch("/api/admin/tags/groups/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: groupId }),
    });

    if (!res.ok) {
      const data = await res.json();
      showAlert(
        data?.error === "Tags in use"
          ? "Cannot delete group: some tags are used in catalogue entries."
          : "Failed to delete group.",
        "error"
      );
      setGroups(snapshot);
    }
  }

  /* -----------------------------
     Group edit save
     ----------------------------- */
  async function saveGroupEdit(group: TagGroup) {
    const payload: any = { id: group.id };
    if (!group.is_system) payload.name = groupNameDraft.trim();
    payload.icon = groupIconDraft;

    const res = await fetch("/api/admin/tags/groups/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      showAlert("Failed to update group", "error");
      return;
    }

    setGroups((prev) =>
      prev.map((g) =>
        g.id !== group.id
          ? g
          : {
              ...g,
              name: payload.name ?? g.name,
              icon: payload.icon,
            }
      )
    );

    setEditingGroupId(null);
  }

  function cancelNewGroup() {
    setCreatingGroup(false);
    setNewGroupName("");
    setNewGroupIcon(null);
  }

  async function saveNewGroup() {
    if (!newGroupName.trim() || !newGroupIcon) return;

    const res = await fetch("/api/admin/tags/groups/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newGroupName.trim(),
        slug: slugify(newGroupName),
        icon: newGroupIcon,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      showAlert(data?.error ?? "Failed to create group", "error");
      return;
    }

    const data = await res.json();

    // ✅ append only — no reorder, no replace
    setGroups((prev) => [...prev, data.group]);

    cancelNewGroup();
  }

  /* -----------------------------
     Render
     ----------------------------- */
  return (
    <>
      <div className="flex flex-col p-1 gap-1 md:gap-3 md:p-3 overflow-hidden h-full">
        {/* Title */}
        <div className="text-5xl md:text-7xl font-light py-1">
          Tags Management
        </div>

        <div className="overflow-y-auto overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 h-full">
            <div className="bg-white rounded-3xl p-3 flex flex-col min-h-65 border-4 border-dashed border-badge-border">
              {!creatingGroup ? (
                <button
                  onClick={() => setCreatingGroup(true)}
                  className="flex-1 flex flex-col items-center justify-center cursor-pointer gap-2 text-text-muted hover:text-foreground"
                >
                  <div className="text-2xl mb-2">
                    <Plus size={24} />
                  </div>
                  <div className="text-lg">New Group</div>
                  <div className="text-sm">Click to create a new tag group</div>
                </button>
              ) : (
                <>
                  {/* Header */}
                  <input
                    autoFocus
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Group name"
                    className="font-medium text-xl bg-transparent border-b border-gray-300 focus:outline-none focus:border-black p-2"
                  />

                  {/* Icon picker */}
                  <div className="flex-1 overflow-auto mt-4">
                    <div className="flex flex-wrap gap-2">
                      {TAG_GROUP_ICON_KEYS.map((icon) => (
                        <button
                          key={icon}
                          onClick={() => setNewGroupIcon(icon)}
                          className={`w-12 h-12 rounded-full flex items-center justify-center ${
                            newGroupIcon === icon
                              ? "bg-foreground text-background"
                              : "hover:bg-gray-100"
                          }`}
                        >
                          {getTagGroupIcon(icon)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-2 pt-3">
                    <button
                      onClick={cancelNewGroup}
                      className="flex justify-center items-center gap-2 px-3 py-1.5 text-md rounded-full bg-button-background hover:bg-button-hover-background"
                    >
                      <X size={20} />
                      Cancel
                    </button>
                    <button
                      onClick={saveNewGroup}
                      disabled={!newGroupName || !newGroupIcon}
                      className="flex justify-center items-center gap-2 px-3 py-1.5 text-md rounded-full bg-black text-white hover:bg-gray-900"
                    >
                      <Save size={20} />
                      Save
                    </button>
                  </div>
                </>
              )}
            </div>
            {groups.map((group) => (
              <div
                key={group.id}
                className="relative rounded-3xl p-3 flex flex-col min-h-65 border border-badge-border bg-white"
              >
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 aspect-square rounded-full bg-input-background flex items-center justify-center">
                      {getTagGroupIcon(group.icon)}
                    </div>

                    <div>
                      {editingGroupId === group.id && !group.is_system ? (
                        <input
                          value={groupNameDraft}
                          onChange={(e) => setGroupNameDraft(e.target.value)}
                          className="font-medium text-xl bg-transparent border-b border-gray-300 focus:outline-none focus:border-black"
                        />
                      ) : (
                        <div className="font-medium text-xl">{group.name}</div>
                      )}

                      <div className="text-xs font-bold text-text-muted flex items-center gap-1">
                        <span>{group.tags.length} tags</span>

                        {group.is_system && (
                          <>
                            <span>•</span>
                            <span className="text-orange-500">system</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Menu */}
                  <div className="relative">
                    <button
                      onClick={() =>
                        setOpenMenuGroupId(
                          openMenuGroupId === group.id ? null : group.id
                        )
                      }
                      className="p-1 rounded hover:bg-gray-100"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {openMenuGroupId === group.id && (
                      <div
                        ref={menuRef}
                        className="absolute right-0 mt-2 w-40 bg-card-background border border-badge-border rounded-3xl shadow z-10 overflow-hidden"
                      >
                        <button
                          onClick={() => {
                            setEditingGroupId(group.id);
                            setGroupNameDraft(group.name);
                            setGroupIconDraft(group.icon);
                            setOpenMenuGroupId(null);
                          }}
                          className="block w-full p-4 text-sm text-left hover:bg-gray-50"
                        >
                          {group.is_system ? "Edit Icon" : "Edit Group"}
                        </button>

                        {!group.is_system && (
                          <button
                            onClick={() => {
                              setOpenMenuGroupId(null);
                              requestDeleteGroup(group);
                            }}
                            className="block w-full p-4 text-sm text-left text-red-600 hover:bg-gray-50"
                          >
                            Delete Group
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Body */}
                {editingGroupId === group.id ? (
                  <>
                    <div className="flex-1 flex h-fit mt-4">
                      <div className="flex flex-wrap gap-2">
                        {TAG_GROUP_ICON_KEYS.map((icon) => (
                          <button
                            key={icon}
                            onClick={() => setGroupIconDraft(icon)}
                            className={`w-12 h-12 rounded-full flex items-center justify-center ${
                              groupIconDraft === icon
                                ? "bg-foreground text-background"
                                : "hover:bg-gray-100"
                            }`}
                          >
                            {getTagGroupIcon(icon)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3">
                      <button
                        onClick={() => setEditingGroupId(null)}
                        className="flex justify-center items-center gap-2 px-3 py-1.5 text-md rounded-full bg-button-background hover:bg-button-hover-background"
                      >
                        <X size={20} />
                        Cancel
                      </button>
                      <button
                        onClick={() => saveGroupEdit(group)}
                        className="flex justify-center items-center gap-2 px-3 py-1.5 text-md rounded-full bg-black text-white hover:bg-gray-900"
                      >
                        <Save size={20} />
                        Save
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap gap-2 overflow-auto mt-4">
                    {group.tags.map((tag) => (
                      <div
                        key={tag.id}
                        className="inline-flex items-center gap-1 p-1 text-md rounded-full bg-badge-background border border-badge-border"
                      >
                        {editingTagId === tag.id ? (
                          <input
                            value={editingTagName}
                            autoFocus
                            onChange={(e) => setEditingTagName(e.target.value)}
                            onBlur={() => saveTagRename(group.id, tag)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter")
                                saveTagRename(group.id, tag);
                              if (e.key === "Escape") setEditingTagId(null);
                            }}
                            className="bg-transparent outline-none pl-2"
                          />
                        ) : (
                          <>
                            <span
                              onClick={() => {
                                setEditingTagId(tag.id);
                                setEditingTagName(tag.name);
                              }}
                              className="cursor-pointer pl-2"
                            >
                              {tag.name}
                            </span>
                            <button
                              onClick={() => requestDeleteTag(group, tag)}
                              className="ml-1 text-gray-400 hover:bg-red-600 hover:text-white rounded-full p-1"
                            >
                              <X size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    ))}

                    {creatingTagGroupId === group.id ? (
                      <div
                        ref={newTagRef}
                        className="inline-flex items-center gap-1 w-full max-w-72"
                      >
                        <input
                          value={newTagName}
                          autoFocus
                          onChange={(e) => setNewTagName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveNewTag(group.id);
                            if (e.key === "Escape") cancelNewTag();
                          }}
                          className="inline-flex items-center text-md px-3 w-full py-1 h-8 rounded-full bg-badge-background border border-badge-border outline-none"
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
                        onClick={() => setCreatingTagGroupId(group.id)}
                        className="h-8 aspect-square rounded-full bg-badge-background hover:bg-badge-border border border-badge-border flex items-center justify-center"
                      >
                        <Plus size={14} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirm.open}
        title={confirm.type === "group" ? "Delete tag group?" : "Delete tag?"}
        description={
          confirm.type === "group"
            ? `This group contains ${confirm.tagCount} tags and is used in ${confirm.entryCount} catalogue entries. Deleting it is permanent.`
            : confirm.entryCount
            ? `This tag is used in ${confirm.entryCount} catalogue entries.`
            : "This tag is not used in any catalogue entry."
        }
        confirmText="Delete"
        cancelText="Cancel"
        confirmVariant="danger"
        onConfirm={
          confirm.type === "group" ? confirmDeleteGroup : confirmDeleteTag
        }
        onCancel={() => setConfirm({ open: false })}
      />
    </>
  );
}
