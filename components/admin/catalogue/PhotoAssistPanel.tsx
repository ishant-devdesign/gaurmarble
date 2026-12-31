"use client";

import { useEffect, useRef, useState } from "react";
import { ScanEye, RefreshCw, Check, Info } from "lucide-react";
import {
  analysePhoto, approvedReferenceUrl, candidateTags, colorTagIds, descriptionVariant, loadAssistTags,
  suggestedTitle, type PhotoAnalysis, type TagGroup,
} from "@/lib/catalogue/photo-assist";

export type PhotoAssistPatch = { title?: string; description?: string; tagIds?: string[] };
type Props = {
  photo: File | null;
  title: string;
  description: string;
  selectedTagIds: string[];
  onApply: (patch: PhotoAssistPatch) => void;
};

const primary = "rounded-full bg-black text-white px-4 py-2 text-sm font-medium disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent";
const secondary = "rounded-full border border-input-border bg-white px-4 py-2 text-sm hover:bg-input-background focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50";

export default function PhotoAssistPanel({ photo, title, description, selectedTagIds, onApply }: Props) {
  const [analysis, setAnalysis] = useState<{ source: File; value: PhotoAnalysis } | null>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [groups, setGroups] = useState<TagGroup[]>([]);
  const [descriptionDraft, setDescriptionDraft] = useState<{ title: string; tags: string; value: string; index: number } | null>(null);
  const [descriptionLoading, setDescriptionLoading] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const descriptionController = useRef<AbortController | null>(null);

  useEffect(() => () => {
    controller.current?.abort();
    controller.current = null;
  }, [photo]);
  useEffect(() => () => descriptionController.current?.abort(), []);

  const current = analysis?.source === photo ? analysis.value : null;
  const busy = !!photo && pending === photo;
  const tagSignature = [...selectedTagIds].sort().join(",");
  const draftCurrent = descriptionDraft?.title === title && descriptionDraft.tags === tagSignature
    ? descriptionDraft : null;

  async function run() {
    if (!photo || busy) return;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setPending(photo);
    setError("");
    try {
      const value = await analysePhoto(photo, request.signal);
      if (request.signal.aborted) return;
      setAnalysis({ source: photo, value });
      setGroups(value.groups);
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

  async function generateDescription() {
    if (!title.trim() || descriptionLoading) return;
    const request = new AbortController();
    descriptionController.current?.abort();
    descriptionController.current = request;
    setDescriptionLoading(true);
    const index = (draftCurrent?.index ?? -1) + 1;
    let known = groups;
    try {
      if (!known.length && selectedTagIds.length) known = await loadAssistTags(request.signal);
      if (request.signal.aborted) return;
      setGroups(known);
    } catch { if (request.signal.aborted) return; /* safe title-only fallback */ }
    finally {
      if (descriptionController.current === request) setDescriptionLoading(false);
    }
    if (!request.signal.aborted) setDescriptionDraft({ title, tags: tagSignature, value: descriptionVariant(title, selectedTagIds, known, index), index });
  }

  function toggleSuggestedTag(id: string) {
    if (!selectedTagIds.includes(id)) onApply({ tagIds: [id] });
  }

  const localColorTags = current ? colorTagIds(current.descriptor, current.groups)
    .map(id => current.groups.flatMap(g => g.tags).find(t => t.id === id)).filter(Boolean) : [];
  return (
    <section aria-label="Photo assist" className="rounded-3xl border border-input-border bg-input-background p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-medium text-lg flex items-center gap-2"><ScanEye size={20} /> Photo assist</h3>
          <p className="text-xs text-neutral-600 mt-1">Local colour and texture matching, using your existing public catalogue. Your new photo stays on this device until you publish.</p>
        </div>
      </div>
      {photo ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={run} disabled={busy} className={primary}>{busy ? "Comparing photos…" : current ? "Analyse again" : "Suggest from photo"}</button>
          {busy && <button type="button" onClick={cancel} className={secondary}>Cancel</button>}
        </div>
      ) : <p className="text-xs text-neutral-600">Choose or capture a stone photo above to get visual suggestions.</p>}
      {busy && <p role="status" className="text-xs text-neutral-600">Reading colours and comparing available reference photos locally.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {current && (
        <div className="space-y-3" aria-live="polite">
          <p className="text-xs text-neutral-700 flex gap-2"><Info size={16} className="shrink-0" /> Lighting, camera angle and similar patterns can mislead. This cannot determine stone species, origin, finish, thickness, or dimensions. Review and confirm all suggestions.</p>
          {current.descriptor.lightness < 0.18 && <p className="text-sm text-amber-800">Photo is very dark. Better lighting may improve the estimate.</p>}
          {current.descriptor.lightness > 0.88 && <p className="text-sm text-amber-800">Photo is very bright. Check that highlights still show the stone texture.</p>}
          <div className="rounded-2xl bg-white p-3 space-y-2">
            <p className="text-xs text-neutral-600">Estimated dominant colour: <strong>{current.descriptor.color}</strong></p>
            <p className="font-medium">{suggestedTitle(current.descriptor)}</p>
            {title !== suggestedTitle(current.descriptor) && <button type="button" className={secondary} onClick={() => onApply({ title: suggestedTitle(current.descriptor) })}>{title.trim() ? "Replace title with suggestion" : "Use suggested title"}</button>}
            {localColorTags.length ? <div className="flex flex-wrap gap-2">
              {localColorTags.map(tag => tag && <button key={tag.id} type="button" disabled={selectedTagIds.includes(tag.id)} className={secondary} onClick={() => toggleSuggestedTag(tag.id)}>{selectedTagIds.includes(tag.id) ? <Check size={14} className="inline" /> : "+"} {tag.name}</button>)}
            </div> : <p className="text-xs text-neutral-600">No matching colour tag in your existing tags. You can choose one manually.</p>}
          </div>
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Visually similar catalogue entries</h4>
            <p className="text-xs text-neutral-600">Compared {current.compared} readable reference photos{current.total > current.compared ? ` from ${current.total} published entries` : ""}. These are appearance matches, not identity predictions.</p>
            {!current.matches.length && <p className="text-xs text-neutral-700">No sufficiently similar reference found.</p>}
            {current.matches.map(({reference,score}) => {
              const tags = candidateTags(reference, current.groups);
              const preview = approvedReferenceUrl(reference.image_url, window.location.origin);
              return <div className="rounded-2xl bg-white border border-input-border p-3 space-y-2" key={reference.id}>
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
                {tags.length > 0 && <p className="text-xs text-neutral-600">Existing entry tags, not inferred facts about your photo. Select only those you know apply.</p>}
                <div className="flex flex-wrap gap-2">{tags.map(tag => <button key={tag.id} type="button" className={secondary} disabled={selectedTagIds.includes(tag.id)} title={tag.group} onClick={() => toggleSuggestedTag(tag.id)}>{selectedTagIds.includes(tag.id) ? <Check size={14} className="inline" /> : "+"} {tag.name}</button>)}</div>
              </div>;
            })}
          </div>
          {current.warnings.map(warning => <p key={warning} role="status" className="text-xs text-neutral-600">{warning}</p>)}
        </div>
      )}
      <div className="border-t border-input-border pt-3 space-y-2">
        <h4 className="text-sm font-medium">Description helper</h4>
        <p className="text-xs text-neutral-600">Creates a plain draft from your current title and confirmed catalogue tags, without inventing stone details. You can edit it before saving.</p>
        <button type="button" className={secondary + " flex gap-2 items-center"} disabled={!title.trim() || descriptionLoading} onClick={generateDescription}><RefreshCw size={15} /> {descriptionLoading ? "Preparing…" : draftCurrent ? "Regenerate description" : "Draft description"}</button>
        {draftCurrent && <div className="space-y-2 rounded-2xl bg-white p-3">
          <p className="text-sm">{draftCurrent.value}</p>
          <button type="button" className={primary} onClick={() => onApply({ description: draftCurrent.value })}>{description.trim() ? "Replace description with draft" : "Use this description"}</button>
        </div>}
      </div>
    </section>
  );
}
