"use client";
import { useState } from "react";
import { ShoppingBag, X } from "lucide-react";
import ContactForm from "../home/ContactForm";
import type { RequestedItem } from "@/lib/inquiry/validation";
export type ShortlistItem = RequestedItem & { name: string; serial_number: string };
export default function QuoteShortlist({ items, setItems }: { items: ShortlistItem[]; setItems: (items: ShortlistItem[]) => void }) {
  const [open, setOpen] = useState(false);
  const [success, setSuccess] = useState(false);
  function change(id: string, field: "quantity" | "notes", value: string) {
    setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
  }
  return <section id="quote-shortlist" className="bg-card-background border border-badge-border rounded-3xl p-4 md:p-6 flex flex-col gap-4">
    <div className="flex items-center flex-wrap justify-between gap-3">
      <div className="flex items-center gap-3"><ShoppingBag aria-hidden="true" /><div><h2 className="text-2xl font-medium">Stone shortlist ({items.length})</h2><p className="text-sm opacity-70">Select stones to request a single quote. No payment required.</p></div></div>
      {!!items.length && <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); setSuccess(false); }} className="rounded-full px-5 py-3 bg-foreground text-background">{open ? "Hide shortlist" : "Review & request quote"}</button>}
    </div>
    {success && !items.length && <p role="status">Your quote inquiry was received. Thank you.</p>}
    {!items.length && !success && <p className="text-sm">Add stones from the catalogue below. Your shortlist stays on this browser.</p>}
    {open && !!items.length && <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="flex flex-col gap-3">
        {items.map(item => <div key={item.id} className="bg-background rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex justify-between items-center gap-2">
            <div><p className="font-semibold">{item.name}</p><p className="text-sm opacity-70">#{item.serial_number}</p></div>
            <button type="button" aria-label={`Remove ${item.name}`} onClick={() => setItems(items.filter(x => x.id !== item.id))} className="p-2 rounded-full border border-badge-border"><X size={18}/></button>
          </div>
          <label className="text-sm flex flex-col gap-1">Quantity or dimensions (optional)<input className="bg-card-background border border-input-border rounded-xl px-3 py-2" value={item.quantity ?? ""} maxLength={120} onChange={e => change(item.id,"quantity",e.target.value)} placeholder="e.g. 30 sq ft or 2 slabs" /></label>
          <label className="text-sm flex flex-col gap-1">Stone notes (optional)<input className="bg-card-background border border-input-border rounded-xl px-3 py-2" value={item.notes ?? ""} maxLength={300} onChange={e => change(item.id,"notes",e.target.value)} placeholder="e.g. flooring, finish or preferred thickness" /></label>
        </div>)}
      </div>
      <ContactForm items={items.map(({id, quantity, notes}) => ({id, quantity, notes}))} onSuccess={() => { setItems([]); setOpen(false); setSuccess(true); }} />
    </div>}
  </section>;
}
