"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

import EditorShell from "@/components/admin/catalogue/EditorShell";
import StepDetails from "@/components/admin/catalogue/StepDetails";
import StepTags from "@/components/admin/catalogue/StepTags";
import EntryPreview from "@/components/admin/catalogue/EntryPreview";
import CustomButton from "@/components/ui/CustomButton";
import { ChevronLeft } from "lucide-react";
import { useAlert } from "@/components/ui/AlertProvider";
import StepTagsSkeleton from "@/components/admin/catalogue/StepTagsSkeleton";
import type { TagGroup } from "@/components/admin/catalogue/StepTags";

/* =========================
   Types
========================= */
type EntryDraftState = {
  entryId: string | null;
  serialNumber: string;
  name: string;
  description: string;
  imageFile: File | null;
  imageUrl: string | null;
  selectedTagIds: string[];
  status: "draft" | "published" | null;
  isDirty: boolean;
};

/* =========================
   API helpers
========================= */
async function createDraft(payload: {
  serialNumber: string;
  name: string;
  description: string;
}) {
  const res = await fetch("/api/admin/catalogue/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Draft creation failed");
  return res.json();
}

async function uploadImage(entryId: string, file: File) {
  const formData = new FormData();
  formData.append("entryId", entryId);
  formData.append("image", file);

  const res = await fetch("/api/admin/catalogue/image", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error("Image upload failed");
}

async function updateDetails(payload: {
  entryId: string;
  serialNumber: string;
  name: string;
  description: string;
}) {
  const res = await fetch("/api/admin/catalogue/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Update failed");
}

async function saveTags(payload: { entryId: string; tagIds: string[] }) {
  const res = await fetch("/api/admin/catalogue/tags", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to save tags");
}

async function fetchTags() {
  const res = await fetch("/api/tags/list");
  if (!res.ok) throw new Error("Failed to load tags");
  return res.json();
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
export default function NewEntryPage() {
  const router = useRouter();
  const showAlert = useAlert();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [tagGroups, setTagGroups] = useState<TagGroup[]>([]);
  const [loadingTags, setLoadingTags] = useState(false);

  const [showBackDialog, setShowBackDialog] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const serialValidationTimeoutRef = useRef<number | null>(null);
  const [serialChecking, setSerialChecking] = useState(false);

  const [savingStep2, setSavingStep2] = useState(false);
  const [isSerialValid, setIsSerialValid] = useState(false);
  const [isSerialFormatValid, setIsSerialFormatValid] = useState(true);

  const [state, setState] = useState<EntryDraftState>({
    entryId: null,
    serialNumber: "",
    name: "",
    description: "",
    imageFile: null,
    imageUrl: null,
    selectedTagIds: [],
    status: null,
    isDirty: false,
  });

  const SERIAL_FORMAT_REGEX = /^[A-Z0-9-]+$/;

  /* =========================
     Debounced serial validation (1s) + instant format validation
     - Sends UPPERCASE serial to API
     - Ensures that the response is applied only if the serial hasn't changed
  ========================= */
  useEffect(() => {
    // clear any existing debounce
    if (serialValidationTimeoutRef.current) {
      clearTimeout(serialValidationTimeoutRef.current);
    }

    const raw = state.serialNumber.trim();

    // empty = reset everything
    if (!raw) {
      setIsSerialFormatValid(true);
      setIsSerialValid(false);
      setSerialChecking(false);
      return;
    }

    // instant format validation (only allow A-Z, 0-9, hyphen)
    if (!SERIAL_FORMAT_REGEX.test(raw)) {
      setIsSerialFormatValid(false);
      setIsSerialValid(false);
      setSerialChecking(false);
      return;
    }

    setIsSerialFormatValid(true);

    const serialToValidate = raw.toUpperCase();

    serialValidationTimeoutRef.current = window.setTimeout(async () => {
      setSerialChecking(true);

      try {
        const res = await fetch("/api/admin/catalogue/check-serial", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ serial: serialToValidate }),
        });

        if (!res.ok) throw new Error("Check failed");

        const data = await res.json();

        // only apply if serial still matches
        if (state.serialNumber.trim().toUpperCase() === serialToValidate) {
          setIsSerialValid(!data.exists);
        }
      } catch (e) {
        console.error(e);
        if (state.serialNumber.trim().toUpperCase() === serialToValidate) {
          setIsSerialValid(false);
        }
      } finally {
        if (state.serialNumber.trim().toUpperCase() === serialToValidate) {
          setSerialChecking(false);
        }
      }
    }, 1000);

    return () => {
      if (serialValidationTimeoutRef.current) {
        clearTimeout(serialValidationTimeoutRef.current);
      }
    };
  }, [state.serialNumber]);

  /* =========================
     Load tags (Step 2 only)
  ========================= */
  useEffect(() => {
    if (step !== 2) return;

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
  }, [step]);

  /* =========================
     Validation (Step 1)
  ========================= */
  const isStep1Valid =
    state.serialNumber.trim() &&
    isSerialFormatValid &&
    isSerialValid &&
    state.name.trim() &&
    state.imageUrl;

  /* =========================
     Resolve preview tags
  ========================= */
  const resolvedPreviewTags =
    tagGroups.length === 0
      ? null
      : tagGroups
          .flatMap((g) =>
            g.tags.map((t) => ({
              id: t.id,
              name: t.name,
              group: { icon: g.icon },
            })),
          )
          .filter((t) => state.selectedTagIds.includes(t.id));

  /* =========================
     Step 2 Save
  ========================= */
  async function handleSaveFromStep2() {
    try {
      setSavingStep2(true);

      // 1️⃣ Create entry via draft (technical step only)
      const data = await createDraft({
        serialNumber: state.serialNumber,
        name: state.name,
        description: state.description,
      });

      const entryId = data.draft.id;

      // 2️⃣ Upload image (if any)
      if (state.imageFile) {
        await uploadImage(entryId, state.imageFile);
      }

      // 3️⃣ Save tags
      await saveTags({
        entryId,
        tagIds: state.selectedTagIds,
      });

      // 4️⃣ Publish immediately
      await publishEntry(entryId);

      setStep(3);
    } catch (e) {
      console.error(e);
      showAlert("Failed to save entry", "error");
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
          : { ...g, tags: [...g.tags, { id: tag.id, name: tag.name }] },
      ),
    );

    // Optional: auto-select on creation
    // setState(p => ({ ...p, selectedTagIds: [...p.selectedTagIds, tag.id] }));
  }

  /* =========================
     Render
  ========================= */
  return (
    <div>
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
                serialValid={isSerialValid}
                serialChecking={serialChecking}
                serialFormatValid={isSerialFormatValid}
                onChangeSerial={(v) =>
                  setState((p) => ({ ...p, serialNumber: v, isDirty: true }))
                }
                onChangeName={(v) =>
                  setState((p) => ({ ...p, name: v, isDirty: true }))
                }
                onChangeDescription={(v) =>
                  setState((p) => ({ ...p, description: v, isDirty: true }))
                }
                onSelectImage={(file) =>
                  setState((p) => ({
                    ...p,
                    imageFile: file,
                    imageUrl: URL.createObjectURL(file),
                    isDirty: true,
                  }))
                }
              />

              <div className="flex justify-between">
                <button
                  onClick={() => setShowBackDialog(true)}
                  className=" whitespace-nowrap
            text-lg md:text-2xl
            group-hover:text-white rounded-full bg-gray-100 px-6 py-4 flex items-center gap-2 md:gap-3 hover:bg-black hover:text-gray-100 transition-colors duration-300"
                >
                  <ChevronLeft className="w-5 md:w-7 h-auto aspect-square" />{" "}
                  Back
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
                      ...p,
                      selectedTagIds: p.selectedTagIds.includes(id)
                        ? p.selectedTagIds.filter((t) => t !== id)
                        : [...p.selectedTagIds, id],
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
        title="Discard entry?"
        description="Your progress will be lost if you go back."
        confirmText="Go back"
        cancelText="Continue editing"
        onConfirm={() => router.push("/admin/inventory")}
        onCancel={() => setShowBackDialog(false)}
      />
    </div>
  );
}
