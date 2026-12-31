"use client";

import StyledCheckbox from "@/components/ui/StyledCheckbox";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Search, X, ChevronLeft, ChevronRight } from "lucide-react";
import { GUIDE_LOCAL_IMAGES, GUIDE_LIMITS, isGuideImageUrl, isGuideUploadUrl } from "@/lib/admin/guide-validation";
import { guideButton, guideIconButton, guideInput, guidePrimary, TextField } from "./GuideFields";

type PickedPhoto = { src: string; alt: string; label: string; id?: string; serial?: string };
export type PhotoFields = { src: string; alt: string; caption?: string; width?: number; height?: number };

function PhotoPicker({ onPick, onClose }: { onPick: (photo: PickedPhoto) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQuery] = useState("");
  const [kind, setKind] = useState<"catalogue" | "uploaded">("catalogue");
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const uploadLock = useRef(false);
  const [uploadError, setUploadError] = useState("");
  const [page, setPage] = useState(1);
  const [images, setImages] = useState<PickedPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const params = new URLSearchParams({ kind, q: q.trim(), page: String(page) });
        const response = await fetch("/api/admin/guides/media?" + params, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Images could not be loaded.");
        if (!controller.signal.aborted) { setImages(data.images ?? []); setHasMore(Boolean(data.hasMore)); }
      } catch (err) {
        if (!controller.signal.aborted) { setError(err instanceof Error ? err.message : "Images could not be loaded."); setImages([]); setHasMore(false); }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [q, page, kind]);
  const choose = (image: PickedPhoto) => { onPick(image); onClose(); };
  async function upload() {
    if (uploadLock.current || !file || !consent) return;
    setUploadError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size < 1 || file.size > 3 * 1024 * 1024) {
      setUploadError("Choose a JPEG, PNG or WebP photo up to 3 MB."); return;
    }
    uploadLock.current = true; setUploading(true);
    try {
      const response = await fetch("/api/admin/guides/media/upload", { method: "POST", headers: { "Content-Type": file.type, "x-gaur-media-consent": "public-image" }, cache: "no-store", body: file });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Photo upload failed.");
      if (typeof data.src !== "string" || !isGuideUploadUrl(data.src, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) throw new Error("The photo upload could not be confirmed; look in the uploaded library before retrying.");
      choose({ src: data.src, alt: "", label: "Uploaded guide photo" });
    } catch (err) { setUploadError(err instanceof Error ? err.message : "Photo upload failed."); }
    finally { uploadLock.current = false; setUploading(false); }
  }
  return <dialog ref={ref} onCancel={event => { event.preventDefault(); if (!uploadLock.current) onClose(); }} aria-labelledby="guide-photo-title"
    className="m-auto w-[calc(100%-1rem)] max-w-3xl max-h-[90dvh] overflow-auto rounded-3xl bg-white p-4 sm:p-6 text-black shadow-xl backdrop:bg-black/45">
    <div className="flex items-start justify-between gap-3">
      <div><p className="text-xs font-medium uppercase tracking-widest text-neutral-600">Media library</p><h2 id="guide-photo-title" className="text-2xl font-medium">Choose an approved photo</h2></div>
      <button type="button" className={guideIconButton} disabled={uploading} onClick={onClose} aria-label="Close media picker"><X size={20}/></button>
    </div>
    <p className="my-3 text-sm leading-relaxed text-neutral-600">Choose a site image, a published catalogue photo, or an image already uploaded for guides. No external image URLs are accepted. Catalogue photos may stop displaying if their stock images are replaced or removed.</p>
    <h3 className="my-3 font-medium">Site images</h3>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {GUIDE_LOCAL_IMAGES.map(image => <PhotoCard key={image.src} image={image} choose={choose} disabled={uploading}/>)}
    </div>
    <fieldset disabled={uploading} className="mt-5 rounded-2xl border border-badge-border p-3 space-y-3">
      <legend className="text-sm font-medium px-1">Upload an owned photo</legend>
      <p className="text-sm leading-relaxed text-neutral-700">JPEG, PNG or WebP up to 3 MB. Images are resized for the web. Uploaded files are publicly accessible by URL immediately, even before a guide is published. Only upload imagery you own or have permission to use. Files remain in the media library if you discard a draft.</p>
      <label className="flex flex-col gap-1 text-sm font-medium">Choose image file
        <input type="file" accept="image/jpeg,image/png,image/webp" className={guideInput + " file:mr-2 file:rounded-full file:border-0 file:bg-white file:px-3 file:py-1 file:text-sm"}
          onChange={event => { setFile(event.target.files?.[0] ?? null); setConsent(false); setUploadError(""); }}/>
      </label>
      <label className="flex items-start gap-2 text-sm"><StyledCheckbox checked={consent} onChange={e => setConsent(e.target.checked)}/><span>I own or may publish this photo and understand its URL will be public.</span></label>
      <button type="button" disabled={!file || !consent || uploading} className={guidePrimary} onClick={upload}><ImagePlus size={16}/> {uploading ? "Uploading…" : "Upload & use photo"}</button>
      {uploadError && <p role="alert" className="text-sm text-rose-800">{uploadError}</p>}
    </fieldset>
    <div className="flex gap-1 mt-5 flex-wrap rounded-full bg-neutral-100 p-1 w-fit" role="group" aria-label="Photo source">
      <button type="button" disabled={uploading} className={guideButton + (kind === "catalogue" ? " !bg-black !text-white" : "")} aria-pressed={kind === "catalogue"} onClick={() => { if (kind !== "catalogue") { setKind("catalogue"); setPage(1); setLoading(true); } }}>Catalogue</button>
      <button type="button" disabled={uploading} className={guideButton + (kind === "uploaded" ? " !bg-black !text-white" : "")} aria-pressed={kind === "uploaded"} onClick={() => { if (kind !== "uploaded") { setKind("uploaded"); setPage(1); setLoading(true); } }}>Uploaded photos</button>
    </div>
    <h3 className="mb-2 mt-3 font-medium">{kind === "catalogue" ? "Published catalogue" : "Previously uploaded photos"}</h3>
    {kind === "catalogue" && <label className="flex items-center gap-2">
      <Search size={19} aria-hidden className="shrink-0 text-neutral-600"/>
      <input className={guideInput} aria-label="Search catalogue images" placeholder="Search stone name or serial…" value={q} maxLength={120}
        onChange={e => { setLoading(true); setQuery(e.target.value); setPage(1); }}/>
    </label>}
    <div className="my-3 min-h-20">
      {loading ? <p role="status" className="p-4 text-sm text-neutral-600">Loading photos…</p> :
        error ? <p role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p> :
        images.length ? <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{images.map(image => <PhotoCard key={image.id ?? image.src} image={image} choose={choose} disabled={uploading}/>)}</div> :
        <p className="p-4 text-sm text-neutral-600">No photos match this selection.</p>}
    </div>
    <nav className="flex items-center justify-between gap-2" aria-label="Image library pages">
      <button type="button" className={guideButton} disabled={uploading || loading || page <= 1} onClick={() => { setLoading(true); setPage(page - 1); }}><ChevronLeft size={16}/> Previous</button>
      <span className="text-sm">Page {page}</span>
      <button type="button" className={guideButton} disabled={uploading || loading || !hasMore} onClick={() => { setLoading(true); setPage(page + 1); }}>Next <ChevronRight size={16}/></button>
    </nav>
    <button type="button" className={guidePrimary + " mt-5 w-full"} disabled={uploading} onClick={onClose}>Done</button>
  </dialog>;
}
function PhotoCard({ image, choose, disabled = false }: { image: PickedPhoto; choose: (photo: PickedPhoto) => void; disabled?: boolean }) {
  if (!isGuideImageUrl(image.src, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) return null;
  return <button type="button" disabled={disabled} onClick={() => choose(image)} className="text-left rounded-2xl border border-badge-border bg-badge-background overflow-hidden hover:border-neutral-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">
    {/* eslint-disable-next-line @next/next/no-img-element -- approved catalogue source only */}
    <img src={image.src} alt="" loading="lazy" className="w-full aspect-[4/3] object-cover bg-neutral-100" />
    <span className="block p-2 text-sm font-medium break-words">{image.label}{image.serial && <span className="block text-xs text-neutral-600">#{image.serial}</span>}</span>
  </button>;
}
export function GuidePhotoField({ value, onChange, caption = true, label = "Photo" }: { value: PhotoFields; onChange: (value: PhotoFields) => void; caption?: boolean; label?: string }) {
  const [open, setOpen] = useState(false);
  const safe = value.src && isGuideImageUrl(value.src, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  return <div className="flex flex-col gap-3 min-w-0">
    {safe ? <div className="max-w-sm">
      {/* eslint-disable-next-line @next/next/no-img-element -- approved catalogue source only */}
      <img src={value.src} alt={value.alt} loading="lazy" className="w-full max-h-48 object-contain rounded-2xl bg-neutral-100" />
    </div> : <div className="bg-neutral-100 rounded-2xl min-h-24 flex flex-col items-center justify-center gap-1 text-neutral-600">
      <ImagePlus size={22} aria-hidden/><span className="text-sm">{value.src ? "Photo is not in the approved library" : "No photo selected"}</span>
    </div>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className={guideButton} onClick={() => setOpen(true)}><ImagePlus size={18}/> {value.src ? "Change" : "Choose"} {label.toLowerCase()}</button>
      {value.src && <button type="button" className={guideButton} onClick={() => onChange({ src: "", alt: "", ...(caption ? { caption: "" } : {}) })}><X size={15}/> Clear</button>}
    </div>
    <TextField label={`${label} description (alt text)`} value={value.alt} maxLength={GUIDE_LIMITS.short}
      onChange={alt => onChange({ ...value, alt })} note="Describe the relevant visual content for someone who cannot see it."/>
    {caption && <TextField label="Caption (optional)" value={value.caption ?? ""} maxLength={GUIDE_LIMITS.body} onChange={text => onChange({ ...value, caption: text })} multiline rows={2}/>}
    {open && <PhotoPicker onClose={() => setOpen(false)} onPick={image => onChange({ src: image.src, alt: image.alt, ...(caption && value.caption ? { caption: value.caption } : {}) })}/>}
  </div>;
}
