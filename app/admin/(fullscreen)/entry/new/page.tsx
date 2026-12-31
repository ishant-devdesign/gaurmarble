"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

import EditorShell from "@/components/admin/catalogue/EditorShell";
import PhotoAssistPanel from "@/components/admin/catalogue/PhotoAssistPanel";
import StyledCheckbox from "@/components/ui/StyledCheckbox";
import CatalogueSuccessTransition from "@/components/admin/catalogue/CatalogueSuccessTransition";
import { catalogueReturnUrl, requireCatalogueMutation } from "@/lib/admin/catalogue-mutations";
import StepDetails from "@/components/admin/catalogue/StepDetails";
import StepTags from "@/components/admin/catalogue/StepTags";
import EntryPreview from "@/components/admin/catalogue/EntryPreview";
import CustomButton from "@/components/ui/CustomButton";
import { ChevronLeft } from "lucide-react";
import { useAlert } from "@/components/ui/AlertProvider";
import StepTagsSkeleton from "@/components/admin/catalogue/StepTagsSkeleton";
import { missingRequiredGroups } from "@/lib/admin/required-tags";
import { publishDraft, validSerial, type DraftCheckpoint } from "@/lib/admin/draft-workflow";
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
  return requireCatalogueMutation(res, "create");
}

async function uploadImage(entryId: string, file: File) {
  const formData = new FormData();
  formData.append("entryId", entryId);
  formData.append("image", file);

  const res = await fetch("/api/admin/catalogue/image", {
    method: "POST",
    body: formData,
  });
  await requireCatalogueMutation(res, "image");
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
  await requireCatalogueMutation(res, "update", payload.entryId);
}

async function saveTags(payload: { entryId: string; tagIds: string[] }) {
  const res = await fetch("/api/admin/catalogue/tags", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  await requireCatalogueMutation(res, "tags");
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
    body: JSON.stringify({ entryId, reviewedRequiredTags: true }), // gated by confirmed step
  });

  await requireCatalogueMutation(res, "publish");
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
  const [tagError, setTagError] = useState("");
  const [tagRetry, setTagRetry] = useState(0);
  const [tagsConfirmed, setTagsConfirmed] = useState(false);
  const checkpoint = useRef<DraftCheckpoint<File>>({entryId:null,uploadedImage:null});
  const savingRef = useRef(false);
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


  /* =========================
     Debounced serial validation (1s) + instant format validation
     - Sends UPPERCASE serial to API
     - Ensures that the response is applied only if the serial hasn't changed
  ========================= */
  useEffect(() => {
    if (checkpoint.current.entryId) { setIsSerialValid(true); setSerialChecking(false); return; }
    const serial = state.serialNumber.trim().toUpperCase();
    setIsSerialValid(false);
    setIsSerialFormatValid(!serial || validSerial(serial));
    if (!validSerial(serial)) {setSerialChecking(false);return;}
    const controller = new AbortController();
    let current = true;
    setSerialChecking(true);
    serialValidationTimeoutRef.current = window.setTimeout(async()=>{
      try{
        const res=await fetch("/api/admin/catalogue/check-serial",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({serial}),signal:controller.signal});
        if(!res.ok)throw new Error("Check failed");
        const data=await res.json();
        if(current)setIsSerialValid(data.exists===false);
      } catch{if(current)setIsSerialValid(false);}
      finally{if(current)setSerialChecking(false);}
    },350);
    return()=>{current=false;controller.abort();if(serialValidationTimeoutRef.current)clearTimeout(serialValidationTimeoutRef.current);};
  },[state.serialNumber]);
  useEffect(()=>()=>{if(state.imageUrl?.startsWith("blob:"))URL.revokeObjectURL(state.imageUrl);},[state.imageUrl]);

  /* =========================
     Load tags (Step 2 only)
  ========================= */
  useEffect(() => {
    if (step === 3) return;

    let cancelled = false;

    (async () => {
      try {
        setLoadingTags(true);
        setTagError("");
        const data = await fetchTags();
        if (!cancelled) setTagGroups(data.groups);
      } catch {
        if (!cancelled) setTagError("Unable to load tags. Please retry.");
      } finally {
        if (!cancelled) setLoadingTags(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [step,tagRetry]);

  /* =========================
     Validation (Step 1)
  ========================= */
  const isStep1Valid =
    state.serialNumber.trim() &&
    isSerialFormatValid &&
    isSerialValid && !serialChecking &&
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
  const missing = missingRequiredGroups(tagGroups,state.selectedTagIds);
  useEffect(()=>setTagsConfirmed(false),[state.selectedTagIds]);
  async function handleSaveFromStep2() {
    if(savingRef.current||!isStep1Valid||loadingTags||tagError||missing.length||!tagsConfirmed)return;
    savingRef.current=true;setSavingStep2(true);
    try {
      const details={serialNumber:state.serialNumber.trim(),name:state.name.trim(),description:state.description.trim()};
      const publishedId = await publishDraft(checkpoint.current,details,state.imageFile,state.selectedTagIds,{
        create:async details=>(await createDraft(details)).draft.id,
        update:(entryId,details)=>updateDetails({entryId,...details}),
        upload:uploadImage,
        tags:(entryId,tagIds)=>saveTags({entryId,tagIds}),
        publish:publishEntry,
        onDraft:entryId=>setState(previous=>({...previous,entryId,status:"draft"})),
      });
      setState(previous=>({...previous,entryId:publishedId,status:"published",isDirty:false}));
      setStep(3);
    }catch{
      showAlert(checkpoint.current.entryId?"Your draft is saved. Retry publishing to finish this same entry.":"Could not create entry. Check the serial number and retry.","error");
    }finally{savingRef.current=false;setSavingStep2(false);}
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
                serialValid={isSerialValid}
                serialReadOnly={!!state.entryId}
                photoAssist={<PhotoAssistPanel photo={state.imageFile} title={state.name} description={state.description} selectedTagIds={state.selectedTagIds} onApply={patch=>setState(previous=>({...previous,name:patch.title??previous.name,description:patch.description??previous.description,selectedTagIds:[...new Set([...previous.selectedTagIds,...(patch.tagIds??[])])].filter(id=>!patch.removeTagIds?.includes(id)),isDirty:true}))}/>}
                serialChecking={serialChecking}
                serialFormatValid={isSerialFormatValid}
                onChangeSerial={(v) => {setIsSerialValid(false);setSerialChecking(true);setState((p) => ({ ...p, serialNumber: v, isDirty: true }));}}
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
              </div>
              <div data-entry-actions className="shrink-0 flex items-center justify-between gap-2 border-t border-input-border pt-2">
                <button
                  onClick={() => state.isDirty ? setShowBackDialog(true) : router.push("/admin/inventory")}
                  className=" whitespace-nowrap
            text-base md:text-2xl
            group-hover:text-white rounded-full bg-gray-100 min-h-12 px-3 sm:px-6 py-3 md:py-4 flex items-center gap-1 md:gap-3 hover:bg-black hover:text-gray-100 transition-colors duration-300"
                >
                  <ChevronLeft className="w-5 md:w-7 h-auto aspect-square" />{" "}
                  Back
                </button>

                <CustomButton
                  className="min-h-12"
                  onClick={() => {setTagsConfirmed(false);setStep(2);}}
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
              {tagError ? <div role="alert" className="p-4 rounded-2xl bg-input-background">{tagError} <button className="rounded-full border px-4 py-2" onClick={()=>setTagRetry(n=>n+1)}>Retry</button></div> : loadingTags ? (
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

              <div className="rounded-2xl border border-badge-border bg-input-background p-3 space-y-2">
                <p className="text-sm font-medium">Required groups: Color, Thickness, Finish, Stone Type.</p>
                {missing.length ? <p role="status" className="text-sm">Still needed: {missing.join(", ")}. Select thickness and finish using the actual stone specifications.</p> : <label className="flex min-h-12 items-start gap-3 rounded-2xl p-2 text-base"><StyledCheckbox checked={tagsConfirmed} onChange={event=>setTagsConfirmed(event.target.checked)} disabled={savingStep2}/><span>I reviewed and confirm the selected tags describe this stone accurately.</span></label>}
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
                  disabled={savingStep2 || loadingTags || !!tagError || !!missing.length || !tagsConfirmed}
                >
                  {savingStep2 ? "Publishing…" : "Publish entry"}
                </CustomButton>
              </div>
            </div>
          ) : null
        }
        right={
          step === 3 ? (
            <div className="scrollbar-black flex flex-col items-center justify-between text-white w-full h-full rounded-3xl overflow-auto py-6">
              <h2 role="status" className="text-xl font-thin text-center w-full">
                Step 3 of 3 · Entry <span className="text-gray-400">published.</span>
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
        title={state.entryId?"Leave saved draft?":"Discard entry?"}
        description={state.entryId?"The draft remains in your catalogue. You can finish editing it later.":"Your unsaved progress will be lost if you go back."}
        confirmText="Go back"
        cancelText="Continue editing"
        onConfirm={() => router.push("/admin/inventory")}
        onCancel={() => setShowBackDialog(false)}
      />
    </div>
  );
}
