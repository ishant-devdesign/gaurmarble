"use client";
import { motion, useReducedMotion } from "framer-motion";

import { ArrowDown, ArrowUp, Copy, Plus, Trash2, X } from "lucide-react";
import type { GuideBlock } from "@/lib/guides/types";
import { GUIDE_BLOCK_TYPES, GUIDE_LIMITS, type GuideBlockType } from "@/lib/admin/guide-validation";
import { GuidePhotoField } from "./GuidePhotoPicker";
import { guideButton, guideIconButton, guideInput, LabelField, TextField, TextItems } from "./GuideFields";

export const BLOCK_NAMES: Record<GuideBlockType, string> = {
  heading: "Heading", paragraph: "Paragraph", list: "List", checklist: "Checklist", callout: "Callout", quote: "Quote", divider: "Divider",
  table: "Table", accordion: "Accordion / FAQ", "two-columns": "Two columns", image: "Image", gallery: "Gallery", link: "Link", metric: "Metric", timeline: "Timeline", stepper: "Stepper", video: "Video",
};
export function newGuideBlock(type: GuideBlockType): GuideBlock {
  switch (type) {
    case "heading": return { type, text: "", level: 2 };
    case "paragraph": return { type, text: "" };
    case "list": return { type, ordered: false, items: [""] };
    case "checklist": return { type, items: [""] };
    case "callout": return { type, title: "", text: "" };
    case "quote": return { type, text: "", attribution: "" };
    case "divider": return { type };
    case "table": return { type, headers: ["", ""], rows: [["", ""]] };
    case "accordion":
    case "timeline":
    case "stepper": return { type, items: [{ title: "", text: "" }] };
    case "two-columns": return { type, left: "", right: "" };
    case "image": return { type, src: "", alt: "", caption: "" };
    case "gallery": return { type, images: [{ src: "", alt: "", caption: "" }] };
    case "link": return { type, label: "", href: "" };
    case "metric": return { type, value: "", label: "", detail: "" };
    case "video": return { type, src: "", title: "", caption: "" };
  }
}
export function BlockChooser({ value, onChange, onAdd, disabled }: { value: GuideBlockType; onChange: (type: GuideBlockType) => void; onAdd: () => void; disabled: boolean }) {
  return <div className="rounded-3xl border-2 border-dashed border-badge-border p-4 flex flex-col sm:flex-row sm:items-end gap-2">
    <div className="flex-1 min-w-0">
      <LabelField label="Block type"><select aria-label="Block type" value={value} onChange={e => onChange(e.target.value as GuideBlockType)} className={guideInput}>
        {GUIDE_BLOCK_TYPES.map(type => <option key={type} value={type}>{BLOCK_NAMES[type]}</option>)}
      </select></LabelField>
    </div>
    <button type="button" className={guideButton + " !bg-black !text-white"} onClick={onAdd} disabled={disabled}><Plus size={18}/> Add block</button>
  </div>;
}
function PairItems({ items, onChange, label }: { items: { title: string; text: string }[]; onChange: (items: { title: string; text: string }[]) => void; label: string }) {
  return <div className="flex flex-col gap-3">
    {items.map((item, i) => <div key={i} className="rounded-2xl bg-badge-background p-3 flex flex-col gap-3 border border-badge-border">
      <div className="flex items-center justify-between"><span className="text-xs font-medium text-neutral-600 uppercase tracking-wider">{label} {i + 1}</span><button className={guideIconButton} type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}><X size={16}/></button></div>
      <TextField label="Title" value={item.title} maxLength={GUIDE_LIMITS.short} onChange={title => onChange(items.map((entry, j) => j === i ? { ...entry, title } : entry))}/>
      <TextField label="Text" value={item.text} multiline maxLength={GUIDE_LIMITS.body} onChange={text => onChange(items.map((entry, j) => j === i ? { ...entry, text } : entry))}/>
    </div>)}
    <button type="button" className={guideButton + " self-start"} disabled={items.length >= GUIDE_LIMITS.items} onClick={() => onChange([...items, { title: "", text: "" }])}><Plus size={16}/> Add {label.toLowerCase()}</button>
  </div>;
}

function GuideTableEditor({ block, onChange }: { block: Extract<GuideBlock, { type: "table" }>; onChange: (block: GuideBlock) => void }) {
  const { headers, rows } = block;
  return <div className="min-w-0 flex flex-col gap-3">
    <p className="text-xs text-neutral-600">Scroll horizontally to edit a wide comparison. Keep column titles short on phones.</p>
    <div className="overflow-x-auto rounded-2xl border border-badge-border">
      <table className="min-w-max w-full text-sm">
        <thead><tr className="bg-badge-background">
          <th scope="col" className="px-2 text-left text-xs text-neutral-600">Row</th>
          {headers.map((header, column) => <th scope="col" key={column} className="p-2 min-w-44">
            <div className="flex gap-1">
              <input className={guideInput + " !rounded-xl !px-2 !py-2"} maxLength={GUIDE_LIMITS.short} value={header} aria-label={`Column ${column + 1} heading`}
                onChange={e => onChange({ ...block, headers: headers.map((value, j) => j === column ? e.target.value : value) })}/>
              <button type="button" className={guideIconButton} disabled={headers.length <= 1} aria-label={`Remove column ${column + 1}`} onClick={() => onChange({ ...block, headers: headers.filter((_, j) => j !== column), rows: rows.map(row => row.filter((_, j) => j !== column)) })}><X size={15}/></button>
            </div>
          </th>)}
        </tr></thead>
        <tbody>{rows.map((row, r) => <tr key={r} className="border-t border-badge-border">
          <th scope="row" className="p-2 align-top"><button type="button" className={guideIconButton} aria-label={`Remove table row ${r + 1}`} onClick={() => onChange({ ...block, rows: rows.filter((_, j) => j !== r) })}><X size={15}/></button></th>
          {row.map((cell, c) => <td key={c} className="p-2 min-w-40">
            <textarea rows={2} className={guideInput + " !rounded-xl !px-2 !py-2 resize-y"} maxLength={GUIDE_LIMITS.cells} value={cell} aria-label={`Row ${r + 1}, column ${c + 1}`}
              onChange={e => onChange({ ...block, rows: rows.map((values, i) => i === r ? values.map((v, j) => j === c ? e.target.value : v) : values) })}/>
          </td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={guideButton} disabled={rows.length >= GUIDE_LIMITS.rows} onClick={() => onChange({ ...block, rows: [...rows, headers.map(() => "")] })}><Plus size={16}/> Add row</button>
      <button type="button" className={guideButton} disabled={headers.length >= GUIDE_LIMITS.columns} onClick={() => onChange({ ...block, headers: [...headers, ""], rows: rows.map(row => [...row, ""]) })}><Plus size={16}/> Add column</button>
    </div>
  </div>;
}
function BlockContent({ block, onChange }: { block: GuideBlock; onChange: (block: GuideBlock) => void }) {
  switch (block.type) {
    case "heading": return <>
      <LabelField label="Heading level"><select aria-label="Heading level" className={guideInput} value={block.level ?? 2} onChange={e => onChange({ ...block, level: e.target.value === "3" ? 3 : 2 })}><option value="2">Section (H2)</option><option value="3">Subheading (H3)</option></select></LabelField>
      <TextField label="Heading" value={block.text} onChange={text => onChange({ ...block, text })} maxLength={GUIDE_LIMITS.short}/>
    </>;
    case "paragraph": return <TextField label="Paragraph" value={block.text} onChange={text => onChange({ ...block, text })} multiline rows={5} maxLength={GUIDE_LIMITS.body}/>;
    case "list": return <>
      <LabelField label="List style"><select aria-label="List style" className={guideInput} value={block.ordered ? "ordered" : "bullets"} onChange={e => onChange({ ...block, ordered: e.target.value === "ordered" })}><option value="bullets">Bulleted</option><option value="ordered">Numbered</option></select></LabelField>
      <TextItems items={block.items} label="Item" maxItems={GUIDE_LIMITS.items} maxChars={GUIDE_LIMITS.body} onChange={items => onChange({ ...block, items })}/>
    </>;
    case "checklist": return <TextItems items={block.items} label="Checklist item" maxItems={GUIDE_LIMITS.items} maxChars={GUIDE_LIMITS.body} onChange={items => onChange({ ...block, items })}/>;
    case "callout": return <>
      <TextField label="Callout title" value={block.title} onChange={title => onChange({ ...block, title })} maxLength={GUIDE_LIMITS.short}/>
      <TextField label="Callout text" value={block.text} onChange={text => onChange({ ...block, text })} multiline maxLength={GUIDE_LIMITS.body}/>
    </>;
    case "quote": return <>
      <TextField label="Quotation" value={block.text} onChange={text => onChange({ ...block, text })} multiline maxLength={GUIDE_LIMITS.body}/>
      <TextField label="Attribution (optional)" value={block.attribution ?? ""} onChange={attribution => onChange({ ...block, attribution })} maxLength={GUIDE_LIMITS.short}/>
    </>;
    case "divider": return <div className="py-3"><hr className="border-neutral-300"/><p className="mt-2 text-xs text-neutral-600 text-center">A simple section divider.</p></div>;
    case "table": return <GuideTableEditor block={block} onChange={onChange}/>;
    case "accordion": return <PairItems label="Question" items={block.items} onChange={items => onChange({ ...block, items })}/>;
    case "stepper":
    case "timeline": return <PairItems label="Step" items={block.items} onChange={items => onChange({ ...block, items })}/>;
    case "two-columns": return <div className="grid md:grid-cols-2 gap-3">
      <TextField label="Left column" value={block.left} onChange={left => onChange({ ...block, left })} multiline maxLength={GUIDE_LIMITS.body}/>
      <TextField label="Right column" value={block.right} onChange={right => onChange({ ...block, right })} multiline maxLength={GUIDE_LIMITS.body}/>
    </div>;
    case "image": return <GuidePhotoField value={block} onChange={image => onChange({ type: "image", ...image })}/>;
    case "gallery": return <>
      <div className="grid md:grid-cols-2 gap-3">{block.images.map((image, i) => <div key={i} className="rounded-2xl border border-badge-border p-3 min-w-0">
        <div className="flex justify-between items-center mb-3"><span className="text-sm font-medium">Photo {i + 1}</span><button type="button" className={guideIconButton} aria-label={`Remove gallery photo ${i + 1}`} onClick={() => onChange({ ...block, images: block.images.filter((_, j) => j !== i) })}><X size={16}/></button></div>
        <GuidePhotoField value={image} label={`Photo ${i + 1}`} onChange={value => onChange({ ...block, images: block.images.map((v, j) => j === i ? value : v) })}/>
      </div>)}</div>
      <button type="button" className={guideButton + " self-start"} disabled={block.images.length >= GUIDE_LIMITS.gallery} onClick={() => onChange({ ...block, images: [...block.images, { src: "", alt: "" }] })}><Plus size={16}/> Add photo</button>
    </>;
    case "link": return <>
      <TextField label="Link label" value={block.label} onChange={label => onChange({ ...block, label })} maxLength={GUIDE_LIMITS.short}/>
      <TextField label="Link destination" value={block.href} onChange={href => onChange({ ...block, href })} maxLength={2048} note="Use an HTTPS address or a path such as /catalogue."/>
    </>;
    case "video": return <>
      <TextField label="Video title" value={block.title} onChange={title => onChange({ ...block, title })} maxLength={GUIDE_LIMITS.short}/>
      <TextField label="Approved MP4 or WebM file URL" value={block.src} onChange={src => onChange({ ...block, src })} maxLength={2048}
        note="Use an existing, owned catalogue storage video approved by the administrator. No remote embeds or uploads are available here."/>
      <TextField label="Video caption / text alternative" value={block.caption} onChange={caption => onChange({ ...block, caption })} multiline rows={4} maxLength={GUIDE_LIMITS.body}
        note="Explain the video and include relevant spoken words or important sounds. For accessibility, ensure the video itself has captions if needed."/>
    </>;
    case "metric": return <>
      <div className="grid md:grid-cols-2 gap-3"><TextField label="Value" value={block.value} onChange={value => onChange({ ...block, value })} maxLength={GUIDE_LIMITS.short}/>
        <TextField label="Label" value={block.label} onChange={label => onChange({ ...block, label })} maxLength={GUIDE_LIMITS.short}/></div>
      <TextField label="Detail (optional)" value={block.detail ?? ""} onChange={detail => onChange({ ...block, detail })} multiline rows={2} maxLength={GUIDE_LIMITS.body}/>
    </>;
  }
}
export function GuideBlockEditor({ block, index, count, onChange, onMove, onDuplicate, onRemove }: {
  block: GuideBlock; index: number; count: number; onChange: (block: GuideBlock) => void;
  onMove: (delta: number) => void; onDuplicate: () => void; onRemove: () => void;
}) {
  const reduce=useReducedMotion();
  return <motion.section layout={reduce?false:"position"} initial={reduce?false:{opacity:0,y:8,filter:"blur(3px)"}} animate={{opacity:1,y:0,filter:"blur(0px)"}} transition={{duration:reduce?0:.25,ease:[.22,1,.36,1]}} className="rounded-3xl border border-badge-border p-3 sm:p-5 min-w-0 flex flex-col gap-4 bg-white">
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2 min-w-0"><span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700">{String(index + 1).padStart(2, "0")}</span><h3 className="text-lg font-medium">{BLOCK_NAMES[block.type]}</h3></div>
      <div className="flex items-center gap-1 shrink-0">
        <button type="button" className={guideIconButton} disabled={index === 0} aria-label={`Move block ${index + 1} up`} title="Move up" onClick={() => onMove(-1)}><ArrowUp size={16}/></button>
        <button type="button" className={guideIconButton} disabled={index === count - 1} aria-label={`Move block ${index + 1} down`} title="Move down" onClick={() => onMove(1)}><ArrowDown size={16}/></button>
        <button type="button" className={guideIconButton} disabled={count >= GUIDE_LIMITS.blocks} aria-label={`Duplicate block ${index + 1}`} title="Duplicate" onClick={onDuplicate}><Copy size={16}/></button>
        <button type="button" className={guideIconButton + " !text-rose-700 hover:!bg-rose-50"} aria-label={`Remove block ${index + 1}`} title="Remove block" onClick={onRemove}><Trash2 size={16}/></button>
      </div>
    </div>
    <BlockContent block={block} onChange={onChange}/>
  </motion.section>;
}
