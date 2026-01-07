"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EditorShell from "@/components/admin/catalogue/EditorShell";
import StepDetails from "@/components/admin/catalogue/StepDetails";
import StepTags from "@/components/admin/catalogue/StepTags";
import EntryPreview from "@/components/admin/catalogue/EntryPreview";
import CustomButton from "@/components/ui/CustomButton";
import { ChevronLeft } from "lucide-react";
import { EntryCardSkeleton } from "@/components/admin/catalogue/EntryCardSkeleton";
import { useAlert } from "@/components/ui/AlertProvider";
import StepTagsSkeleton from "@/components/admin/catalogue/StepTagsSkeleton";

/* =========================
   Types
========================= */
type EntryEditorState = {
  entryId: string;
  serialNumber: string;
  name: string;
  description: string;
  imageFile: File | null;
  imageUrl: string | null;
  selectedTagIds: string[];
  status: "draft" | "published";
  isDirty: boolean;
};

type TagGroup = {
  id: string;
  icon: string;
  tags: { id: string; name: string }[];
};

/* =========================
   API helpers
========================= */
async function fetchTags() {
  const res = await fetch("/api/tags/list");
  if (!res.ok) throw new Error("Failed to load tags");
  return res.json();
}

async function updateDetails(payload: {
  entryId: string;
  serialNumber: string;
  name: string;
  description: string;
}) {
  await fetch("/api/admin/catalogue/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function uploadImage(entryId: string, file: File) {
  const formData = new FormData();
  formData.append("entryId", entryId);
  formData.append("image", file);
  await fetch("/api/admin/catalogue/image", {
    method: "POST",
    body: formData,
  });
}

async function saveTags(payload: { entryId: string; tagIds: string[] }) {
  await fetch("/api/admin/catalogue/tags", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function publishEntry(entryId: string) {
  const res = await fetch("/api/admin/catalogue/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ entryId }), // ✅ correct key
  });

  if (!res.ok) {
    throw new Error("Failed to publish entry");
  }
}

/* =========================
   Page
========================= */
export default function EditEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const showAlert = useAlert();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // <-- tagGroups state (parent owns it)
  const [tagGroups, setTagGroups] = useState<TagGroup[]>([]);
  const [loadingTags, setLoadingTags] = useState(false);
  const [savingStep2, setSavingStep2] = useState(false);
  const [showBackDialog, setShowBackDialog] = useState(false);

  const [state, setState] = useState<EntryEditorState | null>(null);

  /* Load entry */
  useEffect(() => {
    fetch(`/api/admin/catalogue/${id}`)
      .then((r) => r.json())
      .then((data) =>
        setState({
          entryId: data.entry.id,
          serialNumber: data.entry.serial_number,
          name: data.entry.name,
          description: data.entry.description ?? "",
          imageFile: null,
          imageUrl: data.entry.image_url,
          selectedTagIds: data.tagIds ?? [],
          status: data.entry.status,
          isDirty: false,
        })
      );
  }, [id]);

  /* 🔥 Load tags immediately (needed for Step 1 preview) */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLoadingTags(true);
        const data = await fetchTags();
        if (!cancelled) setTagGroups(data.groups);
      } finally {
        if (!cancelled) setLoadingTags(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!state) return null;

  /* Step-1 validation */
  const isStep1Valid =
    state.serialNumber.trim() && state.name.trim() && state.imageUrl;

  /* Resolve preview tags */
  const resolvedPreviewTags =
    tagGroups.length === 0
      ? null
      : tagGroups
          .flatMap((g) =>
            g.tags.map((t) => ({
              id: t.id,
              name: t.name,
              group: { icon: g.icon },
            }))
          )
          .filter((t) => state.selectedTagIds.includes(t.id));

  async function handleSaveFromStep2() {
    try {
      setSavingStep2(true);

      await updateDetails({
        entryId: state.entryId,
        serialNumber: state.serialNumber,
        name: state.name,
        description: state.description,
      });

      if (state.imageFile) {
        await uploadImage(state.entryId, state.imageFile);
      }

      await saveTags({
        entryId: state.entryId,
        tagIds: state.selectedTagIds,
      });

      // ✅ Always publish
      await publishEntry(state.entryId);

      setStep(3);
    } catch (e) {
      console.error(e);
      showAlert("Failed to save entry");
    } finally {
      setSavingStep2(false);
    }
  }

  /* -------------------------
     New: handle tag created in child (StepTags)
     - adds the created tag into parent tagGroups so preview can render immediately
  ------------------------- */
  function handleCreateTag(groupId: string, tag: { id: string; name: string }) {
    setTagGroups((prev) =>
      prev.map((g) =>
        g.id !== groupId
          ? g
          : { ...g, tags: [...g.tags, { id: tag.id, name: tag.name }] }
      )
    );

    // Optional: if selectedTagIds already contains a temp id for this tag (rare),
    // we could normalize it here. For now we assume the user clicks to select after creation.
  }

  return (
    <>
      <EditorShell
        finished={step === 3}
        left={
          step === 1 ? (
            <div className="flex flex-col gap-3 overflow-hidden h-full justify-between">
              <StepDetails
                serialNumber={state.serialNumber}
                name={state.name}
                description={state.description}
                imageUrl={state.imageUrl}
                serialReadOnly
                onChangeSerial={() => {}}
                onChangeName={(v) => setState((p) => ({ ...p!, name: v }))}
                onChangeDescription={(v) =>
                  setState((p) => ({ ...p!, description: v }))
                }
                onSelectImage={(file) =>
                  setState((p) => ({
                    ...p!,
                    imageFile: file,
                    imageUrl: URL.createObjectURL(file),
                  }))
                }
              />

              <div className="flex justify-between">
                <button
                  onClick={() => setShowBackDialog(true)}
                  className="rounded-full bg-gray-100 px-6 py-4 flex items-center gap-3 text-2xl hover:bg-black hover:text-gray-100 transition-colors duration-300"
                >
                  <ChevronLeft size={24} /> Back
                </button>

                <CustomButton
                  onClick={() => setStep(2)}
                  disabled={!isStep1Valid}
                >
                  Next
                </CustomButton>
              </div>
            </div>
          ) : step === 2 ? (
            <div className="flex flex-col gap-3 overflow-hidden h-full justify-between">
              {loadingTags ? (
                <div className="space-y-4">
                  <StepTagsSkeleton />
                </div>
              ) : (
                <StepTags
                  groups={tagGroups}
                  selectedTagIds={state.selectedTagIds}
                  onToggleTag={(id) =>
                    setState((p) => ({
                      ...p!,
                      selectedTagIds: p!.selectedTagIds.includes(id)
                        ? p!.selectedTagIds.filter((t) => t !== id)
                        : [...p!.selectedTagIds, id],
                    }))
                  }
                  onCreateTag={handleCreateTag}
                />
              )}

              <div className="flex justify-between">
                <button
                  onClick={() => setStep(1)}
                  className="rounded-full bg-gray-100 px-6 py-4 flex items-center gap-3 text-2xl hover:bg-black hover:text-gray-100 transition-colors duration-300"
                >
                  <ChevronLeft size={24} /> Back
                </button>

                <CustomButton
                  onClick={handleSaveFromStep2}
                  disabled={savingStep2}
                >
                  {savingStep2 ? "Saving…" : "Save"}
                </CustomButton>
              </div>
            </div>
          ) : null
        }
        right={
          step === 3 ? (
            <div className="scrollbar-black flex flex-col items-center justify-between text-white w-full h-full rounded-3xl overflow-auto py-6">
              <h2 className="text-xl font-thin text-center w-full">
                Entry <span className="text-gray-400">Saved.</span>
              </h2>
              <div className="flex w-full items-center justify-center h-full min-h-fit p-4">
                <EntryPreview
                  serialNumber={state.serialNumber}
                  name={state.name}
                  description={state.description}
                  imageUrl={state.imageUrl}
                  tags={resolvedPreviewTags}
                />
              </div>

              <div className="text-black">
                <CustomButton onClick={() => router.push("/admin/inventory")}>
                  Done
                </CustomButton>
              </div>
            </div>
          ) : (
            <div className="scrollbar-black flex flex-col items-start justify-between text-white w-full h-full rounded-3xl overflow-auto py-6">
              <h2 className="text-xl font-thin text-center w-full">
                Live <span className="text-gray-400">Preview.</span>
              </h2>

              <div className="flex w-full items-center justify-center h-full min-h-fit p-4">
                <EntryPreview
                  serialNumber={state.serialNumber}
                  name={state.name}
                  description={state.description}
                  imageUrl={state.imageUrl}
                  tags={resolvedPreviewTags}
                />
              </div>
            </div>
          )
        }
      />

      <ConfirmDialog
        open={showBackDialog}
        title="Discard changes?"
        description="Unsaved changes will be lost."
        confirmText="Leave"
        cancelText="Stay"
        onConfirm={() => router.push("/admin/inventory")}
        onCancel={() => setShowBackDialog(false)}
      />
    </>
  );
}
