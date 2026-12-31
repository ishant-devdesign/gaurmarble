"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EditorShell from "@/components/admin/catalogue/EditorShell";
import PhotoAssistPanel from "@/components/admin/catalogue/PhotoAssistPanel";
import StyledCheckbox from "@/components/ui/StyledCheckbox";
import CatalogueSuccessTransition from "@/components/admin/catalogue/CatalogueSuccessTransition";
import { catalogueReturnUrl, requireCatalogueMutation } from "@/lib/admin/catalogue-mutations";
import { missingRequiredGroups, newlyMissingGroups } from "@/lib/admin/required-tags";
import StepDetails from "@/components/admin/catalogue/StepDetails";
import StepTags from "@/components/admin/catalogue/StepTags";
import EntryPreview from "@/components/admin/catalogue/EntryPreview";
import CustomButton from "@/components/ui/CustomButton";
import type { TagGroup } from "@/components/admin/catalogue/StepTags";
import { ChevronLeft } from "lucide-react";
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
  originalImageUrl: string | null;
  selectedTagIds: string[];
  status: "draft" | "published";
  isDirty: boolean;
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
  const response = await fetch("/api/admin/catalogue/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  await requireCatalogueMutation(response, "update", payload.entryId);
}

async function uploadImage(entryId: string, file: File) {
  const formData = new FormData();
  formData.append("entryId", entryId);
  formData.append("image", file);
  const response = await fetch("/api/admin/catalogue/image", {
    method: "POST",
    body: formData,
  });
  await requireCatalogueMutation(response, "image");
}

async function saveTags(payload: { entryId: string; tagIds: string[] }) {
  const response = await fetch("/api/admin/catalogue/tags", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  await requireCatalogueMutation(response, "tags");
}

async function publishEntry(entryId: string) {
  const res = await fetch("/api/admin/catalogue/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ entryId, reviewedRequiredTags: true }), // gated by confirmed step
  });

  await requireCatalogueMutation(res, "publish");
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
  const savingRef = useRef(false);

  // <-- tagGroups state (parent owns it)
  const [tagGroups, setTagGroups] = useState<TagGroup[]>([]);
  const [loadingTags, setLoadingTags] = useState(false);
  const [tagError,setTagError]=useState("");
  const [tagRetry,setTagRetry]=useState(0);
  const [tagsConfirmed,setTagsConfirmed]=useState(false);
  const [originalTags,setOriginalTags]=useState<string[]>([]);
  const [savingStep2, setSavingStep2] = useState(false);
  const [showBackDialog, setShowBackDialog] = useState(false);

  const [state, setState] = useState<EntryEditorState | null>(null);

  /* Load entry */
  useEffect(() => {
    fetch(`/api/admin/catalogue/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setOriginalTags(data.tagIds ?? []);
        setState({
          entryId: data.entry.id,
          serialNumber: data.entry.serial_number,
          name: data.entry.name,
          description: data.entry.description ?? "",
          imageFile: null,
          imageUrl: data.entry.image_url,
          originalImageUrl: data.entry.image_url,
          selectedTagIds: data.tagIds ?? [],
          status: data.entry.status,
          isDirty: false,
        });
      });
  }, [id]);

  /* 🔥 Load tags immediately (needed for Step 1 preview) */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLoadingTags(true);setTagError("");
        const data = await fetchTags();
        if (!cancelled) setTagGroups(data.groups);
      } catch { if(!cancelled)setTagError("Unable to load tags. Please retry."); } finally {
        if (!cancelled) setLoadingTags(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tagRetry]);

  useEffect(()=>setTagsConfirmed(false),[state?.selectedTagIds]);
  if (!state) return null;
  const missing=missingRequiredGroups(tagGroups,state.selectedTagIds);
  const missingBlocking=state.status==="published"?newlyMissingGroups(tagGroups,originalTags,state.selectedTagIds):missing;
  const classificationsChanged=JSON.stringify([...state.selectedTagIds].sort())!==JSON.stringify([...originalTags].sort());
  const needsTagReview=state.status!=="published"||classificationsChanged;
  const canSave=!loadingTags&&!tagError&&!missingBlocking.length&&(!needsTagReview||tagsConfirmed);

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
            })),
          )
          .filter((t) => state.selectedTagIds.includes(t.id));

  async function handleSaveFromStep2() {
    if (!state || !canSave || savingRef.current) return;
    savingRef.current = true;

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

      await publishEntry(state.entryId);

      setState(previous=>previous?({...previous,status:"published",isDirty:false}):previous);
      setStep(3);
    } catch (e) {
      console.error(e);
      showAlert("Could not complete saving. Review the entry and retry; earlier changes may already be saved.","error");
    } finally {
      savingRef.current = false;
      setSavingStep2(false);
    }
  }

  function handleCreateTag(groupId: string, tag: { id: string; name: string }) {
    setTagGroups((prev) =>
      prev.map((g) =>
        g.id !== groupId
          ? g
          : { ...g, tags: [...g.tags, { id: tag.id, name: tag.name }] },
      ),
    );
  }

  return (
    <>
      <EditorShell
        finished={step === 3}
        step={step}
        left={
          step === 1 ? (
            <div className="flex flex-col gap-2 min-h-0 h-full min-w-0">
              <p className="shrink-0 text-sm font-medium text-neutral-600" aria-current="step">Step 1 of 3 · Stone details</p>
              <div data-entry-scroll className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain pr-1 space-y-4">
              <StepDetails
                serialNumber={state.serialNumber}
                name={state.name}
                description={state.description}
                imageUrl={state.imageUrl}
                photoAssist={<PhotoAssistPanel photo={state.imageFile} existingPhotoUrl={state.originalImageUrl} entryId={state.entryId} title={state.name} description={state.description} selectedTagIds={state.selectedTagIds} onApply={patch=>setState(previous=>previous?({...previous,name:patch.title??previous.name,description:patch.description??previous.description,selectedTagIds:[...new Set([...previous.selectedTagIds,...(patch.tagIds??[])])].filter(id=>!patch.removeTagIds?.includes(id)),isDirty:true}):previous)}/>}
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
              </div>
              <div data-entry-actions className="shrink-0 flex items-center justify-between gap-2 border-t border-input-border pt-2">
                <button
                  onClick={() => setShowBackDialog(true)}
                  className="rounded-full bg-gray-100 min-h-12 px-3 sm:px-6 py-3 md:py-4 flex items-center gap-1 md:gap-3 text-base md:text-2xl hover:bg-black hover:text-gray-100 transition-colors duration-300"
                >
                  <ChevronLeft size={24} /> Back
                </button>

                <CustomButton
                  className="min-h-12"
                  onClick={() => setStep(2)}
                  disabled={!isStep1Valid}
                >
                  Next
                </CustomButton>
              </div>
            </div>
          ) : step === 2 ? (
            <div className="flex flex-col gap-2 min-h-0 h-full min-w-0">
              <p className="shrink-0 text-sm font-medium text-neutral-600" aria-current="step">Step 2 of 3 · Classification</p>
              <div data-entry-scroll className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain pr-1 space-y-4">
              {tagError?<div role="alert">{tagError} <button onClick={()=>setTagRetry(n=>n+1)} className="rounded-full border px-4 py-2">Retry</button></div>:loadingTags ? (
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

              <div className="rounded-2xl bg-input-background border border-badge-border p-3 text-sm space-y-2">
                {missingBlocking.length>0?<p role="status">Required tags missing: {missingBlocking.join(", ")}.</p>:missing.length>0?<p>Legacy entry: {missing.join(", ")} still missing. Existing gaps are allowed for unrelated edits; add these details when known.</p>:<p>All four required tag groups selected.</p>}
                {needsTagReview&&!missingBlocking.length&&<label className="flex min-h-12 items-start gap-3 rounded-2xl p-2 text-base"><StyledCheckbox checked={tagsConfirmed} onChange={e=>setTagsConfirmed(e.target.checked)}/><span>I reviewed and confirm these tags are accurate.</span></label>}
              </div>
              </div>
              <div data-entry-actions className="shrink-0 flex items-center justify-between gap-2 border-t border-input-border pt-2">
                <button
                  disabled={savingStep2}
                  onClick={() => setStep(1)}
                  className="rounded-full bg-gray-100 min-h-12 px-3 sm:px-6 py-3 md:py-4 flex items-center gap-1 md:gap-3 text-base md:text-2xl hover:bg-black hover:text-gray-100 transition-colors duration-300"
                >
                  <ChevronLeft size={24} /> Back
                </button>

                <CustomButton
                  className="min-h-12"
                  onClick={handleSaveFromStep2}
                  disabled={savingStep2 || !canSave}
                >
                  {savingStep2 ? "Saving…" : state.status==="published"?"Save changes":"Publish entry"}
                </CustomButton>
              </div>
            </div>
          ) : null
        }
        right={
          step === 3 ? (
            <div className="scrollbar-black flex flex-col items-center justify-between text-white w-full h-full rounded-3xl overflow-auto py-6">
              <h2 role="status" className="text-xl font-thin text-center w-full">
                Entry <span className="text-gray-400">Saved.</span>
              </h2>
              <CatalogueSuccessTransition onComplete={() => router.replace(catalogueReturnUrl(state.entryId))}>
                <EntryPreview
                  serialNumber={state.serialNumber}
                  name={state.name}
                  description={state.description}
                  imageUrl={state.imageUrl}
                  tags={resolvedPreviewTags}
                />
                </CatalogueSuccessTransition>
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
