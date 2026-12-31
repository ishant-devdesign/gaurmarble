"use client";

import { useEffect, useRef, useState } from "react";
import { ScanEye, RefreshCw, Info, Plus, X, ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import StyledCheckbox from "@/components/ui/StyledCheckbox";
import PhotoGuideDialog from "./PhotoGuideDialog";
import WebPhotoAssist from "./WebPhotoAssist";
import MaterialReferenceCard from "./MaterialReferenceCard";
import MaterialSearchPanel from "./MaterialSearchPanel";
import { appendMaterialNote, findMaterialReference, removeMaterialNote } from "@/lib/catalogue/material-reference";
import {
  analysePhoto, approvedReferenceUrl, choosePhotoSource, candidateTags, describePhotoSource, descriptionVariant, loadAssistTags, visualAppearance,
  suggestedTitle, suggestVisualTags, materialConflict, selectedMaterialNames, buildPhotoGuideQuestions, type GuideQuestion, type GuidedDraft, type PhotoAnalysis, type PhotoSource, type PhotoDescriptor, type TagGroup,
} from "@/lib/catalogue/photo-assist";

export type PhotoAssistPatch = { title?: string; description?: string; tagIds?: string[]; removeTagIds?: string[] };
type Props = {
  photo: File | null;
  existingPhotoUrl?: string | null;
  entryId?: string;
  title: string;
  description: string;
  selectedTagIds: string[];
  onApply: (patch: PhotoAssistPatch) => void;
};

const primary = "rounded-full min-h-12 bg-black text-white px-4 py-2 text-base lg:text-sm font-medium disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent";
const secondary = "rounded-full min-h-11 border border-input-border bg-white px-4 py-2 text-base lg:text-sm hover:bg-input-background focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50";

export default function PhotoAssistPanel({ photo, existingPhotoUrl, entryId, title, description, selectedTagIds, onApply }: Props) {
  const source = choosePhotoSource(photo, existingPhotoUrl);
  const reduceMotion = useReducedMotion();
  const [reviewOpen,setReviewOpen]=useState(false);
  const [excludedSuggestionIds, setExcludedSuggestionIds] = useState<Set<string>>(new Set());
  const [analysis, setAnalysis] = useState<{ source: PhotoSource; value: PhotoAnalysis } | null>(null);
  const [pending, setPending] = useState<PhotoSource | null>(null);
  const [error, setError] = useState("");
  const [groups, setGroups] = useState<TagGroup[]>([]);
  const [approvedReferenceKey,setApprovedReferenceKey]=useState<string|null>(null);
  const [confirmedApplications,setConfirmedApplications]=useState<{title:string;values:string[]}|null>(null);
  // Material references may use a known selected type without scanning a
  // photo. This reads only the existing local taxonomy; no external fetch.
  useEffect(()=>{
    const request=new AbortController();
    void loadAssistTags(request.signal).then(value=>{
      if(!request.signal.aborted)setGroups(old=>old.length?old:value);
    }).catch(()=>{});
    return ()=>request.abort();
  },[]);
  const [descriptionDraft, setDescriptionDraft] = useState<{ source: PhotoSource | null; title: string; tags: string; value: string; index: number; usedPhoto: boolean; warning: string } | null>(null);
  const [descriptionLoading, setDescriptionLoading] = useState(false);
  const [guide, setGuide] = useState<{source:PhotoSource|null; questions:GuideQuestion[]; groups:TagGroup[]; visual?:PhotoDescriptor; fromDescription:boolean}|null>(null);
  const lastGuidedSource=useRef<PhotoSource|null|undefined>(undefined);
  const controller = useRef<AbortController | null>(null);
  const descriptionController = useRef<AbortController | null>(null);

  useEffect(() => () => {
    controller.current?.abort();
    controller.current = null;
  }, [source]);
  useEffect(() => () => descriptionController.current?.abort(), [source]);

  const current = analysis?.source === source ? analysis.value : null;
  const busy = !!source && pending === source;
  const tagSignature = [...selectedTagIds].sort().join(",");
  const draftForSource = descriptionDraft?.source === source ? descriptionDraft : null;
  const draftCurrent = draftForSource?.title === title && draftForSource.tags === tagSignature ? draftForSource : null;
  const reference=findMaterialReference(title,selectedMaterialNames(selectedTagIds,groups),materialConflict(title,selectedTagIds,groups));
  const included=!!reference&&!!(draftCurrent?.value??description).includes(reference.reference.publicNote);
  const currentUses=confirmedApplications?.title===title?confirmedApplications.values:[];
  function makeDescription(known:TagGroup[],index:number,visual?:PhotoDescriptor){
    const match=findMaterialReference(title,selectedMaterialNames(selectedTagIds,known),materialConflict(title,selectedTagIds,known));
    const value=descriptionVariant(title,selectedTagIds,known,index,visual,currentUses);
    return match?.reference.key===approvedReferenceKey?appendMaterialNote(value,match):value;
  }
  function toggleReference(){
    if(!reference||reference.basis!=="confirmed-type"||!title.trim())return;
    const base=draftCurrent?.value??(description.trim()||descriptionVariant(title,selectedTagIds,groups,0,current?.descriptor,currentUses));
    if(!base)return;
    setApprovedReferenceKey(included?null:reference.reference.key);
    setDescriptionDraft({source,title,tags:tagSignature,
      value:included?removeMaterialNote(base,reference):appendMaterialNote(base,reference),
      index:draftCurrent?.index??0,usedPhoto:draftCurrent?.usedPhoto??false,warning:draftCurrent?.warning??""});
  }

  function promptGuide(known:TagGroup[],visual:PhotoDescriptor|undefined, fromDescription:boolean, force=false) {
    if (!force && lastGuidedSource.current===source && !materialConflict(title,selectedTagIds,known)) return false;
    const questions=buildPhotoGuideQuestions(title,selectedTagIds,known,visual,force);
    if (!questions.length) return false;
    lastGuidedSource.current=source;
    setGuide({source,questions,groups:known,visual,fromDescription});
    return true;
  }

  async function run() {
    if (!source || busy || descriptionLoading) return;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setPending(source);
    setError("");
    try {
      const value = await analysePhoto(source, request.signal, entryId, existingPhotoUrl);
      if (request.signal.aborted) return;
      setAnalysis({ source, value });
      setReviewOpen(false);
      setExcludedSuggestionIds(new Set());
      setGroups(value.groups);
      promptGuide(value.groups,value.descriptor,false);
    } catch (failure) {
      if (!request.signal.aborted)
        setError(failure instanceof Error ? failure.message : "Could not analyse this photo. You can continue manually.");
    } finally {
      if (controller.current === request) {
        controller.current = null;
        setPending(null);
      }
    }
  }

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setPending(null);
  }

  async function generateDescription(forceGuide=false) {
    if ((!title.trim()&&!source) || descriptionLoading || busy) return;
    const request = new AbortController();
    descriptionController.current?.abort();
    descriptionController.current = request;
    setDescriptionLoading(true);
    const index = (draftCurrent?.index ?? -1) + 1;
    let known = groups;
    let visual = current?.descriptor;
    let warning = "";
    try {
      if (source && !visual) {
        try { visual = await describePhotoSource(source, request.signal); }
        catch { if (request.signal.aborted) return; warning = "Current photo could not be read. This draft uses only the confirmed title and available tags."; }
      }
      if (!known.length) {
        try { known = await loadAssistTags(request.signal); }
        catch { if (request.signal.aborted) return; warning += (warning ? " " : "") + "Some confirmed tags could not be loaded."; }
      }
      if (request.signal.aborted) return;
      setGroups(known);
      if (promptGuide(known,visual,true,forceGuide)) return;
      if(!title.trim()) { setError("Enter a verified name or choose the visual title suggestion to draft a description."); return; }
      setDescriptionDraft({ source, title, tags: tagSignature, value: makeDescription(known,index,visual), index, usedPhoto: !!visual, warning });
    } finally {
      if (descriptionController.current === request) setDescriptionLoading(false);
    }
  }

  function acceptGuide(draft:GuidedDraft){
    if(guide?.source!==source)return;
    setApprovedReferenceKey(draft.reviewedReferenceKey??null);
    setConfirmedApplications(draft.confirmedApplications?.length?{title:draft.title,values:draft.confirmedApplications}:null);
    onApply({title:draft.title,description:draft.description,tagIds:draft.tagIds,removeTagIds:draft.removeTagIds});
    setGuide(null);
  }
  function skipGuide(){
    if(guide?.fromDescription && title.trim()){
      const value=makeDescription(guide.groups,0,guide.visual);
      setDescriptionDraft({source,title,tags:tagSignature,value,index:0,usedPhoto:!!guide.visual,warning:""});
    }
    setGuide(null);
  }

  function toggleSuggestedTag(id: string) {
    if (selectedTagIds.includes(id)) onApply({ removeTagIds: [id] });
    else onApply({ tagIds: [id] });
  }

  const suggestions = current ? suggestVisualTags(current.descriptor, current.groups) : [];
  const selectedSuggestions = suggestions.filter(tag => selectedTagIds.includes(tag.id));
  const unselectedSuggestions = suggestions.filter(tag => !selectedTagIds.includes(tag.id) && !excludedSuggestionIds.has(tag.id));
  const reveal = (delay = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 6, filter: "blur(4px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { duration: reduceMotion ? 0 : .26, delay: reduceMotion ? 0 : delay },
  });
  return (
    <section aria-label="Photo assist" className="rounded-3xl border border-input-border bg-input-background p-3 lg:p-4 space-y-3 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-medium text-lg flex items-center gap-2"><ScanEye size={20} /> Photo assist</h3>
          <p className="text-sm text-neutral-700 mt-1 lg:hidden">Get help with the name, description and colour tags. Review everything before saving.</p>
          <p className="hidden lg:block text-xs text-neutral-600 mt-1">Local analysis runs in this browser. A saved catalogue photo is read from your own catalogue storage; no image is sent unless you save/publish or explicitly request optional web lookup.</p>
        </div>
      </div>
      {source ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={run} disabled={busy || descriptionLoading} className={primary+" flex-1 lg:flex-none"}>{busy ? "Comparing photos…" : current ? "Analyse again" : photo ? "Suggest from photo" : "Analyse current photo"}</button>
          {busy && <button type="button" onClick={cancel} className={secondary}>Cancel</button>}
        </div>
      ) : <p className="text-xs text-neutral-600">{existingPhotoUrl ? "The existing image is not from approved catalogue storage. Choose or capture a local stone photo to analyse it." : "Choose or capture a stone photo above to get visual suggestions."}</p>}
      <button type="button" className="lg:hidden w-full min-h-11 rounded-full border border-input-border bg-white px-3 py-2 text-base font-medium" onClick={()=>{const heading=document.getElementById("manual-stone-details");heading?.focus({preventScroll:true});heading?.scrollIntoView({block:"start",behavior:"auto"});}}>Enter details manually</button>
      {busy && <p role="status" className="text-xs text-neutral-600">Reading colours and comparing available reference photos locally.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {current&&<button type="button" className="lg:hidden w-full min-h-12 flex items-center justify-between gap-2 rounded-2xl border border-input-border bg-white px-3 py-2 text-base font-medium" aria-expanded={reviewOpen} aria-controls="photo-analysis-phone-results" onClick={()=>setReviewOpen(value=>!value)}><span>{reviewOpen?"Hide":"Review"} photo suggestions · {suggestions.length} tags</span><ChevronDown size={18} className={reviewOpen?"rotate-180":""}/></button>}
      <div id="photo-analysis-phone-results" className={reviewOpen?"block":"hidden lg:block"}>
      <AnimatePresence initial={false}>
      {current && (
        <motion.div key="photo-analysis-results" initial={reduceMotion ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reduceMotion ? {} : { height: 0, opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .3, ease: "easeOut" }} className="overflow-hidden">
        <div className="space-y-3 pt-1" aria-live="polite">
          <p className="text-xs text-neutral-700 flex gap-2"><Info size={16} className="shrink-0" /> Lighting, camera angle and similar patterns can mislead. This cannot determine stone species, origin, finish, thickness, or dimensions. Review and confirm all suggestions.</p>
          {current.descriptor.lightness < 0.18 && <p className="text-sm text-amber-800">Photo is very dark. Better lighting may improve the estimate.</p>}
          {current.descriptor.lightness > 0.88 && <p className="text-sm text-amber-800">Photo is very bright. Check that highlights still show the stone texture.</p>}
          <div className="rounded-2xl bg-white p-3 space-y-2">
            <p className="text-xs text-neutral-600">Estimated dominant colour: <strong>{current.descriptor.color}</strong></p>
            <p className="font-medium">{suggestedTitle(current.descriptor)}</p>
            <p className="text-xs text-neutral-700">Visible appearance: {visualAppearance(current.descriptor).contrast}, {visualAppearance(current.descriptor).texture}. {visualAppearance(current.descriptor).pattern}</p>
            {title !== suggestedTitle(current.descriptor) && <button type="button" className={secondary} onClick={() => onApply({ title: suggestedTitle(current.descriptor) })}>{title.trim() ? "Replace title with suggestion" : "Use suggested title"}</button>}
          </div>
          <motion.div {...reveal(.05)} className="rounded-2xl bg-white border border-input-border p-3 space-y-2">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div><h4 className="font-medium text-sm">Suggested tags</h4><p className="text-xs text-neutral-600">{suggestions.length} matched · {selectedSuggestions.length} already selected</p></div>
              <button type="button" className={primary} disabled={!unselectedSuggestions.length} onClick={()=>onApply({ tagIds: unselectedSuggestions.map(tag=>tag.id) })}>Apply all suggested tags ({unselectedSuggestions.length})</button>
            </div>
            <p className="text-xs text-neutral-600">Review the closest available colour or pattern tags. Already-selected matches remain visible. Stone type, finish and dimensions must be confirmed independently.</p>
            {!suggestions.length && <p className="text-xs text-neutral-700">No reliable visual match in the current tag list. Use Quick stone details to choose the actual colour and classifications; no unsupported tags are invented.</p>}
            {suggestions.map(tag=>{
              const selected = selectedTagIds.includes(tag.id);
              const included = !excludedSuggestionIds.has(tag.id);
              return <div key={tag.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-input-border pt-2">
                <label className="flex items-start gap-2 min-w-0 flex-1 text-sm">
                  <StyledCheckbox checked={included} disabled={selected} onChange={()=>setExcludedSuggestionIds(previous=>{const next=new Set(previous);if(next.has(tag.id))next.delete(tag.id);else next.add(tag.id);return next;})} aria-label={`Include ${tag.name} in suggested tags`} />
                  <span><span className="font-medium">{tag.name}</span> <span className="text-xs text-neutral-500">· {tag.group}</span><span className="block text-xs text-neutral-600">{tag.reason}</span></span>
                </label>
                <button type="button" className={secondary+" min-w-24 flex justify-center items-center gap-1"} disabled={!selected&&!included} aria-label={selected?`Remove suggested tag ${tag.name}`:`Apply suggested tag ${tag.name}`} onClick={()=>toggleSuggestedTag(tag.id)}>{selected?<><X size={14}/> Remove</>:<><Plus size={14}/> Apply</>}</button>
                {selected&&<span className="sr-only">Selected</span>}
              </div>;
            })}
          </motion.div>
          <motion.div {...reveal(.14)} className="space-y-2">
            <h4 className="font-medium text-sm">Visually similar catalogue entries</h4>
            <p className="text-xs text-neutral-600">Compared {current.compared} readable reference photos{current.total > current.compared ? ` from ${current.total} published entries` : ""}. These are informational reference matches, not identity predictions or automatic tag suggestions.</p>
            {!current.matches.length && <p className="text-xs text-neutral-700">No sufficiently similar reference found.</p>}
            {current.matches.map(({reference,score},index) => {
              const tags = candidateTags(reference, current.groups);
              const preview = approvedReferenceUrl(reference.image_url, window.location.origin);
              return <motion.div {...reveal(.18 + index*.05)} className="rounded-2xl bg-white border border-input-border p-3 space-y-2" key={reference.id}>
                <div className="flex items-start gap-2">
                  {preview && (
                    // An approved published reference URL only; the new photo is never sent.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-14 h-14 rounded-xl object-cover shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{reference.name}</p>
                    {typeof reference.serial_number === "string" && <p className="text-xs text-neutral-600">{reference.serial_number}</p>}
                    <span className="text-xs text-neutral-600">{score >= .9 ? "Close appearance" : "Possible match"}</span>
                  </div>
                </div>
                {score >= .97 && <p className="text-xs text-amber-800">Very similar appearance. Check this existing entry before publishing to avoid an accidental duplicate.</p>}
                {tags.length > 0 && <p className="text-xs text-neutral-600">Existing entry classifications for comparison only; these are not inferred facts about your photo.</p>}
                <div className="flex flex-wrap gap-2">{tags.map(tag => <span key={tag.id} className="rounded-full bg-input-background px-3 py-1 text-xs" title={tag.group}>{tag.name}</span>)}</div>
              </motion.div>;
            })}
          </motion.div>
          {current.warnings.map(warning => <p key={warning} role="status" className="text-xs text-neutral-600">{warning}</p>)}
        </div>
        </motion.div>
      )}
      </AnimatePresence>
      </div>
      <div className="border-t border-input-border pt-3 space-y-2">
        <h4 className="text-sm font-medium">Description helper</h4>
        {materialConflict(title,selectedTagIds,groups)&&<p role="status" className="text-sm text-amber-800">The stone name and selected type disagree. Confirm or change the stone type before applying a description.</p>}
        <p className="text-sm text-neutral-600">Writes a customer-facing description from the stone’s meaningful visible features, confirmed details and intended applications. Review and edit before saving; it does not invent specifications or installation suitability.</p>
        <button type="button" className={secondary + " flex gap-2 items-center justify-center w-full lg:w-fit"} disabled={(!title.trim()&&!source) || descriptionLoading || busy} onClick={()=>void generateDescription()}><RefreshCw size={15} /> {descriptionLoading ? "Preparing…" : draftForSource ? "Regenerate description" : "Draft description"}</button>
        {(source||title.trim()) && <button type="button" className={secondary+" w-full lg:w-fit"} disabled={descriptionLoading||busy} onClick={()=>void generateDescription(true)}>Answer quick questions</button>}
        {reference&&<MaterialReferenceCard key={reference.reference.key+reference.basis} match={reference} included={included} onToggle={toggleReference} canInclude={!!title.trim()}/>}
        {!reference&&!materialConflict(title,selectedTagIds,groups)&&<p className="text-xs text-neutral-600">Confirm a known stone type to see a brief, sourced material reference. Trade names alone do not verify material identity.</p>}
        {draftForSource && <div className="space-y-2 rounded-2xl bg-white p-3">
          <p className="text-xs text-neutral-600">{draftForSource.usedPhoto ? "Based on current photo and confirmed details" : "Based on confirmed details only"}</p>
          {!draftCurrent && <p className="text-xs text-amber-800" role="status">The title or tags changed. Regenerate to update this draft before applying it.</p>}
          {draftForSource.warning && <p className="text-xs text-amber-800" role="status">{draftForSource.warning}</p>}
          <p className="text-sm">{draftForSource.value}</p>
          <button type="button" className={primary} disabled={!draftCurrent} onClick={() => { if (draftCurrent) onApply({ description: draftCurrent.value }); }}>{description.trim() ? "Replace description with draft" : "Use this description"}</button>
        </div>}
      </div>
      <MaterialSearchPanel key={title+":"+tagSignature} title={title} description={description} selectedTagIds={selectedTagIds} groups={groups} onApply={onApply}/>
      <WebPhotoAssist source={source} onApply={onApply} selectedTagIds={selectedTagIds}/>
      <p className="lg:hidden text-xs text-neutral-600">Local analysis stays on this device. Photos are uploaded only when you save/publish or explicitly choose the optional web lookup.</p>
      {guide&&guide.source===source&&<PhotoGuideDialog questions={guide.questions} title={title} selectedTagIds={selectedTagIds} groups={guide.groups} visual={guide.visual} previousApplications={currentUses} onApply={acceptGuide} onSkip={skipGuide}/>}
    </section>
  );
}
