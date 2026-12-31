"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpenText, ChevronLeft, ChevronRight, Edit3, ExternalLink, Eye, FileText, Globe2, Plus, RefreshCw, Save, Search, X } from "lucide-react";
import type { GuideBlock } from "@/lib/guides/types";
import { GuideBlocks } from "@/components/public/guides/GuideBlocks";
import { safeGuideImage, safeGuideLink } from "@/lib/guides/links";
import { GuidePhotoField } from "@/components/admin/guides/GuidePhotoPicker";
import { BlockChooser, GuideBlockEditor, newGuideBlock } from "@/components/admin/guides/GuideBlockEditor";
import { guideButton, guideIconButton, guideInput, guidePrimary, GuideSelect, TextField } from "@/components/admin/guides/GuideFields";
import { GUIDE_LIMITS, type GuideDocument, type GuideBlockType, type GuideStatus, suggestedGuideSlug, validateGuideDocument } from "@/lib/admin/guide-validation";
import { GuideRowsSkeleton } from "@/components/admin/AdminRouteSkeleton";
import revealStyles from "@/components/ui/skeleton/Skeleton.module.css";

type GuideSummary = Pick<GuideDocument, "slug" | "title" | "excerpt" | "category" | "status"> & { id: string; published_at: string | null; updated_at: string };
type GuideRow = GuideSummary & { blocks: GuideBlock[]; cover: GuideDocument["cover"]; sources: GuideDocument["sources"]; related_slugs: string[] };
type EditorBlock = { key: string; block: GuideBlock };
type EditorState = Omit<GuideDocument, "blocks" | "relatedSlugs"> & {
  id: string | null; updatedAt: string | null; publishedAt: string | null;
  blocks: EditorBlock[]; relatedText: string;
};
const createBlock = (type: GuideBlockType): EditorBlock => ({ key: crypto.randomUUID(), block: newGuideBlock(type) });
const blankEditor = (): EditorState => ({ id: null, updatedAt: null, publishedAt: null, status: "draft", title: "", slug: "", excerpt: "", category: "", blocks: [createBlock("paragraph")], cover: null, sources: [], relatedText: "" });
function fromRow(row: GuideRow): EditorState {
  return {
    id: row.id, updatedAt: row.updated_at, publishedAt: row.published_at,
    status: row.status, title: row.title, slug: row.slug, excerpt: row.excerpt, category: row.category,
    blocks: row.blocks.map(block => ({ key: crypto.randomUUID(), block })), cover: row.cover ?? null,
    sources: row.sources ?? [], relatedText: (row.related_slugs ?? []).join("\n"),
  };
}
function documentFor(draft: EditorState, status = draft.status): GuideDocument {
  return { title: draft.title, slug: draft.slug, excerpt: draft.excerpt, category: draft.category, status,
    blocks: draft.blocks.map(item => item.block), cover: draft.cover, sources: draft.sources,
    relatedSlugs: draft.relatedText.split(/[,\n]/).map(item => item.trim()).filter(Boolean) };
}
function readRow(input: unknown): GuideRow {
  if (!input || typeof input !== "object") throw new Error("The guide response could not be confirmed.");
  const row = input as GuideRow;
  if (typeof row.id !== "string" || typeof row.updated_at !== "string" || typeof row.title !== "string" || typeof row.slug !== "string" ||
      (row.status !== "draft" && row.status !== "published") || !Array.isArray(row.blocks) ||
      !Array.isArray(row.sources) || !Array.isArray(row.related_slugs)) {
    throw new Error("The guide response could not be confirmed. Reopen the guide list before retrying.");
  }
  return row;
}
function StatusPill({ status }: { status: GuideStatus }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${status === "published" ? "bg-emerald-100 text-emerald-800" : "bg-neutral-100 text-neutral-700"}`}>
    {status === "published" ? <Globe2 size={14} aria-hidden/> : <FileText size={14} aria-hidden/>}
    {status === "published" ? "Published" : "Draft"}
  </span>;
}
function displayDate(value: string) {
  try { return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value)); }
  catch { return ""; }
}

function Preview({ editor, narrow, onNarrow }: { editor: EditorState; narrow: boolean; onNarrow: (value: boolean) => void }) {
  const cover = editor.cover?.src ? safeGuideImage(editor.cover.src) : null;
  return <div className="space-y-4 min-w-0">
    <div className="rounded-3xl bg-neutral-100 px-4 py-3 flex flex-wrap justify-between items-center gap-2">
      <div><p className="text-sm font-medium">Private preview</p><p className="text-xs text-neutral-600">Unsaved changes stay here. Links are disabled in preview.</p></div>
      <div className="flex gap-1 rounded-full bg-white p-1"><button type="button" className={guideButton + (narrow ? "" : " !bg-black !text-white")} aria-pressed={!narrow} onClick={() => onNarrow(false)}>Full</button><button type="button" className={guideButton + (narrow ? " !bg-black !text-white" : "")} aria-pressed={narrow} onClick={() => onNarrow(true)}>Phone</button></div>
    </div>
    <article className={`mx-auto w-full min-w-0 rounded-3xl border border-badge-border bg-white p-4 sm:p-6 break-words ${narrow ? "max-w-[390px]" : "max-w-4xl"}`}
      onClickCapture={event => { if (event.target instanceof Element && event.target.closest("a")) event.preventDefault(); }}>
      <p className="text-xs tracking-wider uppercase text-neutral-600">{editor.category || "Guide category"}</p>
      <h1 className="mt-3 text-3xl sm:text-5xl font-light leading-tight">{editor.title || "Guide title"}</h1>
      <p className="my-4 text-base sm:text-lg text-neutral-600">{editor.excerpt || "A brief description will appear here."}</p>
      {cover &&
        // eslint-disable-next-line @next/next/no-img-element -- approved site or catalogue source
        <img src={cover} alt={editor.cover?.alt ?? ""} className="rounded-3xl w-full max-h-[500px] object-contain bg-neutral-100 my-6"/>}
      <GuideBlocks blocks={editor.blocks.map(value => value.block)}/>
      {editor.sources.length > 0 && <div className="mt-8 pt-5 border-t border-neutral-200"><h2 className="text-xl font-medium">Sources & further reading</h2>
        <ul className="mt-3 list-disc pl-5 space-y-1">{editor.sources.map((source, i) => {
          const href = safeGuideLink(source.href);
          return <li key={i} className="break-words text-neutral-700">{href ? <a href={href} className="underline">{source.label || "Source label"}</a> : source.label || "Source"}</li>;
        })}</ul></div>}
    </article>
  </div>;
}
function GuideForm({ editor, setEditor, busy, preview, setPreview, slugManual, setSlugManual }: {
  editor: EditorState; setEditor: (next: EditorState) => void; busy: boolean; preview: boolean; setPreview: (value: boolean) => void; slugManual: boolean; setSlugManual: (value: boolean) => void;
}) {
  const [choice, setChoice] = useState<GuideBlockType>("paragraph");
  const [narrow, setNarrow] = useState(false);
  const changed = <K extends keyof EditorState>(key: K, value: EditorState[K]) => setEditor({ ...editor, [key]: value });
  const updateBlock = (index: number, block: GuideBlock) => changed("blocks", editor.blocks.map((value, i) => i === index ? { ...value, block } : value));
  const moveBlock = (index: number, delta: number) => {
    const next = [...editor.blocks];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    changed("blocks", next);
  };
  return <div className="mx-auto max-w-5xl w-full min-w-0 space-y-4">
    <div className="flex gap-1 bg-neutral-100 rounded-full p-1 w-fit" role="group" aria-label="Guide editor mode">
      <button type="button" className={guideButton + (!preview ? " !bg-black !text-white" : "")} aria-pressed={!preview} onClick={() => setPreview(false)}><Edit3 size={16}/> Write</button>
      <button type="button" className={guideButton + (preview ? " !bg-black !text-white" : "")} aria-pressed={preview} onClick={() => setPreview(true)}><Eye size={17}/> Preview</button>
    </div>
    {preview ? <Preview editor={editor} narrow={narrow} onNarrow={setNarrow}/> :
      <fieldset disabled={busy} className="min-w-0 space-y-4 border-0 p-0 disabled:opacity-80">
        <legend className="sr-only">Guide document</legend>
        <section className="rounded-3xl border border-badge-border p-4 sm:p-5 space-y-4">
          <div><p className="uppercase tracking-widest text-xs text-neutral-600">01 / Article details</p><h2 className="text-xl font-medium mt-1">Tell readers what to expect</h2></div>
          <TextField label="Title" value={editor.title} maxLength={GUIDE_LIMITS.title} placeholder="e.g. Choosing the right finish for your kitchen"
            onChange={title => setEditor({ ...editor, title, slug: !slugManual && !editor.publishedAt ? suggestedGuideSlug(title) : editor.slug })}/>
          <TextField label="URL slug" value={editor.slug} maxLength={GUIDE_LIMITS.slug} readOnly={Boolean(editor.publishedAt)}
            onChange={slug => { setSlugManual(true); changed("slug", slug); }}
            note={editor.publishedAt ? "The public URL remains fixed after the first publication, even when unpublished." : "Lowercase words separated by hyphens, e.g. marble-care-guide."}/>
          <p className="text-xs text-neutral-600 break-all">gaurmarble.com/guides/{editor.slug || "your-title"}</p>
          <TextField label="Excerpt" value={editor.excerpt} onChange={excerpt => changed("excerpt", excerpt)} maxLength={GUIDE_LIMITS.excerpt} multiline rows={3}
            note="A short, useful description for the guide list and search results."/>
          <TextField label="Category" value={editor.category} onChange={category => changed("category", category)} maxLength={GUIDE_LIMITS.category} placeholder="Material selection, Care & maintenance…"/>
          <div className="border-t border-badge-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><h3 className="font-medium">Cover photo (optional)</h3>
              {editor.cover ? <button type="button" className={guideButton} onClick={() => changed("cover", null)}><X size={16}/> Remove cover</button> :
                <button type="button" className={guideButton} onClick={() => changed("cover", { src: "", alt: "" })}><Plus size={16}/> Add cover</button>}
            </div>
            {editor.cover && <GuidePhotoField value={editor.cover} caption={false} label="Cover" onChange={value => changed("cover", { src: value.src, alt: value.alt })}/>}
          </div>
        </section>
        <section className="space-y-3 min-w-0">
          <div className="flex items-end justify-between gap-2 flex-wrap"><div><p className="uppercase tracking-widest text-xs text-neutral-600">02 / Content blocks</p><h2 className="text-xl font-medium mt-1">Build the article</h2></div><p className="text-sm text-neutral-600">{editor.blocks.length}/{GUIDE_LIMITS.blocks} blocks</p></div>
          <p className="text-sm text-neutral-600">Use plain-text blocks, images and structured content. Move or duplicate blocks with the controls above each one.</p>
          {editor.blocks.map((item, index) => <GuideBlockEditor key={item.key} block={item.block} index={index} count={editor.blocks.length}
            onChange={block => updateBlock(index, block)} onMove={delta => moveBlock(index, delta)}
            onDuplicate={() => changed("blocks", [...editor.blocks.slice(0, index + 1), { key: crypto.randomUUID(), block: structuredClone(item.block) }, ...editor.blocks.slice(index + 1)])}
            onRemove={() => changed("blocks", editor.blocks.filter((_, i) => i !== index))}/>)}
          <BlockChooser value={choice} onChange={setChoice} disabled={editor.blocks.length >= GUIDE_LIMITS.blocks}
            onAdd={() => changed("blocks", [...editor.blocks, createBlock(choice)])}/>
        </section>
        <section className="rounded-3xl border border-badge-border p-4 sm:p-5 space-y-4">
          <div><p className="uppercase tracking-widest text-xs text-neutral-600">03 / Further reading</p><h2 className="text-xl font-medium mt-1">Sources & related guides</h2><p className="text-sm text-neutral-600 mt-1">Link to evidence for factual claims and direct readers to other helpful guides.</p></div>
          {editor.sources.map((source, index) => <div key={index} className="rounded-2xl bg-badge-background border border-badge-border p-3 space-y-2">
            <div className="flex justify-between items-center"><span className="text-sm font-medium">Source {index + 1}</span><button type="button" className={guideIconButton} aria-label={`Remove source ${index + 1}`} onClick={() => changed("sources", editor.sources.filter((_, i) => i !== index))}><X size={16}/></button></div>
            <TextField label="Source title" value={source.label} maxLength={GUIDE_LIMITS.short} onChange={label => changed("sources", editor.sources.map((s, i) => i === index ? { ...s, label } : s))}/>
            <TextField label="Source URL" value={source.href} maxLength={2048} onChange={href => changed("sources", editor.sources.map((s, i) => i === index ? { ...s, href } : s))}/>
          </div>)}
          <button type="button" className={guideButton} disabled={editor.sources.length >= GUIDE_LIMITS.links} onClick={() => changed("sources", [...editor.sources, { label: "", href: "" }])}><Plus size={16}/> Add source</button>
          <TextField label="Related guide slugs (optional)" value={editor.relatedText} onChange={text => changed("relatedText", text)} maxLength={1500} multiline rows={3}
            note="One published guide slug per line, without /guides/. Only published, matching guides are shown to readers."/>
        </section>
      </fieldset>}
  </div>;
}

export default function GuidesClient() {
  const [guides, setGuides] = useState<GuideSummary[]>([]);
  const [q, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | GuideStatus>("all");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [saved, setSaved] = useState("");
  const [opening, setOpening] = useState(false);
  const [slugManual, setSlugManual] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<"publish" | "live" | "unpublish" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dirty = Boolean(editor && JSON.stringify(documentFor(editor)) !== saved);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editor) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true); setLoadError("");
      try {
        const params = new URLSearchParams({ page: String(page), q: q.trim() });
        if (filter !== "all") params.set("status", filter);
        const response = await fetch("/api/admin/guides?" + params, { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load guides.");
        if (!controller.signal.aborted) { setGuides(Array.isArray(data.guides) ? data.guides : []); setHasMore(Boolean(data.hasMore)); }
      } catch (err) {
        if (!controller.signal.aborted) { setLoadError(err instanceof Error ? err.message : "Unable to load guides."); setGuides([]); setHasMore(false); }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 180);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [q, filter, page, refresh, editor]);
  useEffect(() => {
    if (!dirty && !busy) return;
    function beforeUnload(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ""; }
    function beforeNavigation(event: Event) {
      if (busy || !window.confirm("Leave Guide Studio and discard unsaved changes?")) event.preventDefault();
    }
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("gmg:before-guide-navigation", beforeNavigation);
    return () => { window.removeEventListener("beforeunload", beforeUnload); window.removeEventListener("gmg:before-guide-navigation", beforeNavigation); };
  }, [dirty, busy]);
  useEffect(() => {
    const d = dialog.current;
    if (confirm && d && !d.open) d.showModal();
    if (!confirm && d?.open) d.close();
  }, [confirm]);

  function start(next: EditorState, generated = false) {
    setEditor(next); setSaved(JSON.stringify(documentFor(next))); setSlugManual(!generated); setPreview(false); setError(""); setNotice("");
    scrollRef.current?.scrollTo(0, 0);
  }
  async function openGuide(id: string) {
    if (opening) return;
    setOpening(true); setError("");
    try {
      const response = await fetch(`/api/admin/guides?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open guide.");
      start(fromRow(readRow(data.guide)));
    } catch (err) { setError(err instanceof Error ? err.message : "Could not open guide."); }
    finally { setOpening(false); }
  }
  function back() {
    if (busy || (dirty && !window.confirm("Discard unsaved changes and return to the guide list?"))) return;
    setEditor(null); setError(""); setNotice(""); setRefresh(r => r + 1); setLoading(true); setPreview(false);
  }
  async function save(target: GuideStatus, action: "save" | "unpublish" = "save") {
    if (!editor || saving.current) return;
    setConfirm(null);
    setError(""); setNotice("");
    let clean: GuideDocument | undefined;
    try {
      if (action === "save") clean = validateGuideDocument(documentFor(editor, target), process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid guide.");
      return;
    }
    saving.current = true; setBusy(true);
    try {
      const response = await fetch("/api/admin/guides", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ id: editor.id, expectedUpdatedAt: editor.updatedAt, action, document: clean }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "The guide could not be saved.");
      const next = fromRow(readRow(data.guide));
      setEditor(next); setSaved(JSON.stringify(documentFor(next))); setSlugManual(true);
      setNotice(action === "unpublish" ? "Guide unpublished. Its saved content remains a private draft." :
        next.status === "published" ? "Guide published. Changes are live." : "Draft saved. It is not public.");
      setRefresh(r => r + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save could not be confirmed. Reopen the list before retrying.");
    } finally { saving.current = false; setBusy(false); }
  }
  const confirmTitle = confirm === "unpublish" ? "Unpublish this guide?" : confirm === "live" ? "Save changes to the live guide?" : "Publish this guide?";
  return <section className="flex flex-col min-h-0 flex-1 h-full min-w-0 overflow-hidden p-1 md:p-3 gap-3">
    {!editor ? <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs tracking-widest uppercase text-neutral-600">Editorial</p><h1 className="text-4xl md:text-6xl font-light leading-none mt-1">Guide Studio</h1><p className="text-sm text-neutral-600 mt-2">Create helpful, searchable articles for customers.</p></div>
        <button type="button" className={guidePrimary} disabled={loading || Boolean(loadError) || opening} onClick={() => start(blankEditor(), true)}><Plus size={18}/> New guide</button>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <label className="flex items-center gap-2 min-w-0 flex-1"><Search size={20} aria-hidden className="text-neutral-600 shrink-0"/><input className={guideInput} value={q} maxLength={120} aria-label="Search guides" placeholder="Search guide titles, slugs or categories…"
          onChange={e => { setQuery(e.target.value); setPage(1); setLoading(true); }}/></label>
        <GuideSelect className="sm:!w-auto" aria-label="Filter guide status" value={filter} onChange={e => { setFilter(e.target.value as "all" | GuideStatus); setPage(1); setLoading(true); }}>
          <option value="all">All guides</option><option value="draft">Drafts</option><option value="published">Published</option>
        </GuideSelect>
      </div>
      {error && <p role="alert" className="bg-rose-50 text-rose-800 rounded-2xl p-3 text-sm">{error}</p>}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {loading ? <GuideRowsSkeleton/> : loadError ? <div role="alert" className="bg-rose-50 rounded-3xl text-rose-800 p-4 space-y-2"><p>{loadError}</p><button type="button" className={guideButton} onClick={() => { setLoading(true); setRefresh(r => r + 1); }}><RefreshCw size={16}/> Retry</button></div> :
          guides.length ? <div className={`space-y-2 ${revealStyles.reveal}`}>{guides.map(guide => <button key={guide.id} type="button" disabled={opening} onClick={() => openGuide(guide.id)}
            className="w-full rounded-3xl border border-badge-border p-4 sm:p-5 text-left hover:bg-badge-background flex gap-3 items-start justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:opacity-60">
            <div className="min-w-0 flex-1"><div className="flex flex-wrap gap-2 items-center"><StatusPill status={guide.status}/><span className="text-xs text-neutral-600">{guide.category || "Uncategorised"}</span></div><h2 className="text-lg md:text-xl font-medium mt-2 break-words">{guide.title}</h2><p className="text-sm text-neutral-600 break-words line-clamp-2 mt-1">{guide.excerpt || "No excerpt yet."}</p><p className="mt-2 text-xs text-neutral-600 break-all">Updated {displayDate(guide.updated_at)} IST • /{guide.slug}</p></div><ArrowRight size={20} className="shrink-0 mt-2"/></button>)}</div> :
          <div className="border-2 border-dashed border-badge-border rounded-3xl text-center p-8 flex flex-col items-center gap-2"><BookOpenText size={28} className="text-neutral-600"/><h2 className="text-xl font-medium">No guides match</h2><p className="text-sm text-neutral-600">Start a guide or change the search and filters.</p></div>}
      </div>
      <nav aria-label="Guide list pages" className="flex justify-between items-center gap-2"><button type="button" className={guideButton} disabled={loading || opening || page <= 1} onClick={() => { setPage(page - 1); setLoading(true); }}><ChevronLeft size={16}/> Previous</button><span className="text-sm">Page {page}</span><button type="button" className={guideButton} disabled={loading || opening || !hasMore} onClick={() => { setPage(page + 1); setLoading(true); }}>Next <ChevronRight size={16}/></button></nav>
    </> : <>
      <div className="border-b border-badge-border pb-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={guideButton} onClick={back} disabled={busy}><ArrowLeft size={17}/> Guides</button>
        <div className="flex items-center gap-2 flex-wrap"><StatusPill status={editor.status}/>
          {editor.status === "published" && editor.id && <a href={`/guides/${editor.slug}`} target="_blank" rel="noopener noreferrer" className={guideButton}>View live <ExternalLink size={14}/></a>}
        </div>
      </div>
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto min-w-0 pr-1 pb-4">
        <GuideForm editor={editor} setEditor={setEditor} busy={busy} preview={preview} setPreview={value => { setPreview(value); scrollRef.current?.scrollTo(0,0); }}
          slugManual={slugManual} setSlugManual={setSlugManual}/>
      </div>
      <div className="pt-2 border-t border-badge-border space-y-2">
        {error && <p role="alert" className="bg-rose-50 text-rose-800 rounded-2xl p-3 text-sm">{error}</p>}
        {notice && <p role="status" className="bg-emerald-50 text-emerald-800 rounded-2xl p-3 text-sm">{notice}</p>}
        <div className="flex flex-wrap justify-between items-center gap-2">
          <p className="text-xs text-neutral-600">{busy ? "Saving…" : dirty ? "Unsaved changes" : editor.id ? "All changes saved" : "New guide"}</p>
          <div className="flex flex-wrap gap-2">
            {editor.status === "draft" ? <>
              <button type="button" className={guideButton} disabled={busy} onClick={() => save("draft")}><Save size={16}/> Save draft</button>
              <button type="button" className={guidePrimary} disabled={busy} onClick={() => setConfirm("publish")}><Globe2 size={16}/> Publish</button>
            </> : <>
              <button type="button" className={guideButton + " !text-rose-800 hover:!bg-rose-50"} disabled={busy} onClick={() => setConfirm("unpublish")}>Unpublish</button>
              <button type="button" className={guidePrimary} disabled={busy || !dirty} onClick={() => setConfirm("live")}><Save size={16}/> Save live changes</button>
            </>}
          </div>
        </div>
      </div>
      <dialog ref={dialog} onCancel={event => { event.preventDefault(); setConfirm(null); }} aria-labelledby="guide-confirm-title"
        className="m-auto max-w-md w-[calc(100%-2rem)] p-5 sm:p-6 rounded-3xl bg-white text-black shadow-xl backdrop:bg-black/45">
        <h2 id="guide-confirm-title" className="text-2xl font-medium">{confirmTitle}</h2>
        <p className="mt-3 text-neutral-700 text-sm leading-relaxed">{confirm === "unpublish" ? "The saved guide will stop appearing publicly and remain available in this editor as a draft. Any unsaved changes in this session will be discarded." : "This version will become publicly visible on the website. Confirm that the content, imagery and sources are ready. The URL stays fixed after publication."}</p>
        <div className="mt-6 flex justify-end flex-wrap gap-2"><button type="button" className={guideButton} onClick={() => setConfirm(null)}>Cancel</button>
          <button type="button" className={guidePrimary} onClick={() => confirm === "unpublish" ? save("draft", "unpublish") : save("published")}>{confirm === "unpublish" ? "Unpublish" : "Confirm"}</button></div>
      </dialog>
    </>}
  </section>;
}
