"use client";
import { useState } from "react";
import { Copy, MessageCircle } from "lucide-react";
import { inquiryShareText, type InquiryShare } from "@/lib/inquiry/whatsapp-share";
export default function WhatsAppInquiryShare({inquiry}:{inquiry:InquiryShare}){
  const [review,setReview]=useState(false);
  const [mode,setMode]=useState<"summary"|"reply">("summary");
  const [copied,setCopied]=useState(false);
  const [reply,setReply]=useState(`Hello ${inquiry.name.trim().split(/\s+/)[0]||"there"}, thank you for contacting Gaur Marble & Granite. We received your inquiry and would be happy to help you with your stone requirements. Could you share any additional details or let us know a convenient time to discuss?\n\nRegards,\nGaur Marble & Granite`);
  const text=mode==="summary"?inquiryShareText(inquiry):reply;
  const phone=(inquiry.phone??"").trim();
  const digits=phone.replace(/[\s()-]/g,"");
  const recipient=/^\+[1-9]\d{7,14}$/.test(digits)?digits.slice(1):/^[6-9]\d{9}$/.test(digits)?"91"+digits:"";
  const url="https://wa.me/"+(mode==="reply"?recipient:"")+"?text="+encodeURIComponent(text);
  return <section className="rounded-2xl bg-input-background p-4 space-y-3" aria-label="Share inquiry">
    <button type="button" aria-expanded={review} onClick={()=>setReview(!review)} className="flex gap-2 items-center rounded-full bg-black text-white px-4 py-2.5 font-medium text-sm"><MessageCircle size={17}/> {review?"Hide WhatsApp drafts":"Share via WhatsApp"}</button>
    {review&&<>
      <div className="flex flex-wrap gap-2" aria-label="WhatsApp draft type">
       <button type="button" aria-pressed={mode==="summary"} onClick={()=>{setMode("summary");setCopied(false);}} className={`rounded-full px-4 py-2 text-sm ${mode==="summary"?"bg-black text-white":"border border-input-border bg-white"}`}>Inquiry summary</button>
       <button type="button" aria-pressed={mode==="reply"} onClick={()=>{setMode("reply");setCopied(false);}} className={`rounded-full px-4 py-2 text-sm ${mode==="reply"?"bg-black text-white":"border border-input-border bg-white"}`}>Reply to customer</button>
      </div>
      <p className="text-xs text-neutral-600">{mode==="summary"?"Review details before sharing with your team.":"Review and edit this draft before contacting the customer. Only send to a customer who welcomes WhatsApp contact."} Nothing is sent automatically.</p>
      <textarea readOnly={mode==="summary"} value={text} onChange={e=>{setReply(e.target.value);setCopied(false);}} aria-label={mode==="summary"?"Inquiry message to share":"Customer reply draft"} rows={7} className="block w-full resize-y rounded-2xl bg-white border border-input-border p-3 text-sm"/>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(text);setCopied(true);}catch{setCopied(false);}}} className="rounded-full border border-input-border bg-white px-4 py-2 text-sm flex items-center gap-2"><Copy size={16}/>{mode==="summary"?"Copy details":"Copy reply"}</button>
      {url.length<=6500&&<a href={url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-input-border bg-white px-4 py-2 text-sm flex gap-2 items-center"><MessageCircle size={16}/> Open WhatsApp</a>}
      {url.length>6500&&<a href="https://web.whatsapp.com/" target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-4 py-2 text-sm">Open WhatsApp Web and paste</a>}</div>{copied&&<p role="status" className="text-xs">Copied. Paste it into the correct conversation.</p>}</>}
  </section>;
}
