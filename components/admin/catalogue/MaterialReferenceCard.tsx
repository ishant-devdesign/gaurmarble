"use client";
import { useState } from "react";
import { BookOpen, ExternalLink } from "lucide-react";
import StyledCheckbox from "@/components/ui/StyledCheckbox";
import type { ReferenceMatch } from "@/lib/catalogue/material-reference";

type Props={match:ReferenceMatch;included:boolean;onToggle:()=>void;canInclude?:boolean};

export default function MaterialReferenceCard({match,included,onToggle,canInclude=true}:Props) {
  const [reviewed,setReviewed]=useState(false);
  const {reference,basis}=match;
  const confirmed=basis==="confirmed-type";
  return <section aria-label="Material reference" className="rounded-2xl border border-input-border bg-white p-3 space-y-2 min-w-0">
    <h4 className="text-sm font-medium flex items-center gap-2"><BookOpen size={16} aria-hidden="true"/> Material reference · {reference.name}</h4>
    <p className="text-sm">{reference.summary}</p>
    <a href={reference.href} target="_blank" rel="noopener noreferrer" className="min-h-11 inline-flex items-center gap-2 px-1 text-sm font-medium underline focus-visible:ring-2 focus-visible:ring-accent">Natural Stone Institute <ExternalLink size={14} aria-hidden="true"/></a>
    <p className="text-xs text-neutral-600">{confirmed?"General material information, not a verification of this particular slab or an installation recommendation.":"Matched a material word in the entered name only. Confirm the actual stone type before using this in a public description."}</p>
    {confirmed&&<label className="flex items-start gap-2 text-sm min-h-11"><StyledCheckbox checked={reviewed||included} onChange={event=>setReviewed(event.target.checked)} disabled={included}/><span>I reviewed the source and understand that its information is general, not a claim about this stone.</span></label>}
    {confirmed&&<button type="button" disabled={!canInclude||(!reviewed&&!included)} onClick={onToggle} className="rounded-full border border-input-border bg-white min-h-11 px-4 py-2 text-sm font-medium hover:bg-input-background disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent">{included?"Remove material note":"Include general material note in draft"}</button>}
  </section>
}
