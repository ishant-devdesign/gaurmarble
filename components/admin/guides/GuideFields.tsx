"use client";

import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { Plus, X } from "lucide-react";
import styles from "./GuideSelect.module.css";

export const guideInput = "w-full min-w-0 rounded-2xl border border-input-border bg-input-background px-4 py-3 text-base text-black outline-none focus-visible:ring-2 focus-visible:ring-black/50";
export const guideButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-input-background px-4 py-2.5 text-sm font-medium text-black hover:bg-input-border disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black";
export const guidePrimary = guideButton + " !bg-black !text-white hover:!bg-neutral-800";
export const guideIconButton = "inline-flex min-w-11 min-h-11 shrink-0 items-center justify-center rounded-full bg-input-background hover:bg-input-border disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black";

export function GuideSelect({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${guideInput} ${styles.select} ${className}`}/>;
}

export function LabelField({ label, note, noteId, children }: { label: string; note?: string; noteId?:string; children: ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-neutral-800">
    <span>{label}</span>{children}{note && <span id={noteId} className="text-xs font-normal leading-relaxed text-neutral-600">{note}</span>}
  </label>;
}
export function TextField({ label, value, onChange, multiline = false, maxLength, placeholder, note, readOnly = false, rows = 4 }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean; maxLength?: number;
  placeholder?: string; note?: string; readOnly?: boolean; rows?: number;
}) {
  const noteId=useId();
  const shared = { "aria-label":label, "aria-describedby":note?noteId:undefined, value, maxLength, placeholder, readOnly, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value) };
  return <LabelField label={label} note={note} noteId={noteId}>{multiline ?
    <textarea {...shared} rows={rows} className={guideInput + " resize-y min-h-24"} /> :
    <input {...shared} className={guideInput + (readOnly ? " text-neutral-600" : "")} />}
  </LabelField>;
}
export function TextItems({ items, onChange, label, maxItems, maxChars }: { items: string[]; onChange: (items: string[]) => void; label: string; maxItems: number; maxChars: number }) {
  return <div className="flex flex-col gap-2">
    {items.map((item, i) => <div key={i} className="flex items-start gap-2">
      <div className="min-w-0 flex-1"><TextField label={`${label} ${i + 1}`} value={item} maxLength={maxChars} onChange={text => onChange(items.map((v, index) => index === i ? text : v))} multiline rows={2} /></div>
      <button type="button" className={guideIconButton + " mt-6"} onClick={() => onChange(items.filter((_, index) => index !== i))} aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}><X size={17}/></button>
    </div>)}
    <button type="button" className={guideButton + " self-start"} disabled={items.length >= maxItems} onClick={() => onChange([...items, ""])}><Plus size={16}/> Add {label.toLowerCase()}</button>
  </div>;
}
