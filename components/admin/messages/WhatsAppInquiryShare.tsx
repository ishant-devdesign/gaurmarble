"use client";
import { useState } from "react";
import { Copy, MessageCircle } from "lucide-react";
import { quoteText, type QuoteItem } from "@/lib/inquiry/validation";

type InquiryShare={name:string;email:string;phone?:string|null;message:string;quote_items?:QuoteItem[]|null};
export default function WhatsAppInquiryShare({inquiry}:{inquiry:InquiryShare}){
  const [review,setReview]=useState(false);
  const [copied,setCopied]=useState(false);
  const text=["Gaur Marble & Granite — Website inquiry",`Name: ${inquiry.name}`,`Email: ${inquiry.email}`,inquiry.phone?`Phone: ${inquiry.phone}`:"",inquiry.quote_items?.length?"Selected stones:\n"+quoteText(inquiry.quote_items):"",inquiry.message?"Project notes:\n"+inquiry.message:""].filter(Boolean).join("\n\n");
  const url="https://wa.me/?text="+encodeURIComponent(text);
  return <section className="rounded-2xl bg-input-background p-4 space-y-3" aria-label="Share inquiry">
    <button type="button" aria-expanded={review} onClick={()=>setReview(!review)} className="flex gap-2 items-center rounded-full bg-black text-white px-4 py-2.5 font-medium text-sm"><MessageCircle size={17}/> {review?"Hide share preview":"Share via WhatsApp"}</button>
    {review&&<><p className="text-xs text-neutral-600">Review the customer details before sharing. Choose the recipient in WhatsApp and send the message yourself.</p><textarea readOnly value={text} aria-label="Inquiry message to share" rows={7} className="block w-full resize-y rounded-2xl bg-white border border-input-border p-3 text-sm"/>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(text);setCopied(true);}catch{setCopied(false);}}} className="rounded-full border border-input-border bg-white px-4 py-2 text-sm flex items-center gap-2"><Copy size={16}/>Copy details</button>
      {url.length<=6500&&<a href={url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-input-border bg-white px-4 py-2 text-sm flex gap-2 items-center"><MessageCircle size={16}/> Open WhatsApp</a>}
      {url.length>6500&&<a href="https://web.whatsapp.com/" target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-4 py-2 text-sm">Open WhatsApp Web and paste</a>}</div>{copied&&<p role="status" className="text-xs">Copied. Paste it into the correct conversation.</p>}</>}
  </section>;
}
