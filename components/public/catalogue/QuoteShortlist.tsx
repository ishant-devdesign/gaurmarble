"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ShoppingBag, X, ArrowRight, ArrowLeft, Check, ImageOff } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import ContactForm from "../home/ContactForm";
import { MAX_QUOTE_ITEMS, type RequestedItem } from "@/lib/inquiry/validation";

export type ShortlistItem = RequestedItem & { name: string; serial_number: string; image_url?: string | null; details?: string[] };
export const SHORTLIST_TRIGGER_ID="stone-shortlist-trigger";

export default function QuoteShortlist({ items, setItems, openOnMount=false,requestedItem=null,selectionWarning="",onDismissRequest,onAddRequested }: { items: ShortlistItem[]; setItems: (items: ShortlistItem[]) => void; openOnMount?:boolean;requestedItem?:ShortlistItem|null;selectionWarning?:string;onDismissRequest?:()=>void;onAddRequested?:()=>void }) {
  const [mounted,setMounted]=useState(false);
  const [open,setOpen]=useState(false);
  const [closing,setClosing]=useState(false);
  const [submitting,setSubmitting]=useState(false);
  const [step,setStep]=useState<"list"|"form"|"success">("list");
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const scroll=useRef<HTMLDivElement>(null);
  const reduced=useReducedMotion();
  useEffect(()=>setMounted(true),[]);
  useEffect(()=>{if(openOnMount)setOpen(true);},[openOnMount]);
  useEffect(()=>{
    if(!open||!mounted)return;
    if(dialog.current&&!dialog.current.open)dialog.current.showModal();
    const old=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return()=>{document.body.style.overflow=old;};
  },[open,mounted]);
  useEffect(()=>{scroll.current?.scrollTo({top:0,behavior:"instant"});},[step]);
  function dismiss(){
    if(closing||submitting)return;
    if(reduced){finishClose();return;}
    setClosing(true);
  }
  function finishClose(){
    dialog.current?.close();setOpen(false);setClosing(false);trigger.current?.focus();
  }
  useEffect(()=>{
    if(!closing)return;
    const timeout=window.setTimeout(finishClose,400);
    return()=>clearTimeout(timeout);
  },[closing]);
  function change(id:string,field:"quantity"|"notes",value:string){
    setItems(items.map(item=>item.id===id?{...item,[field]:value}:item));
  }
  if(!mounted)return null;
  return createPortal(<>
    <motion.button id={SHORTLIST_TRIGGER_ID} ref={trigger} type="button" aria-label={`Open stone shortlist, ${items.length} selected`} aria-haspopup="dialog" aria-expanded={open}
      onClick={()=>{if(step==="success"&&items.length)setStep("list");setOpen(true);}}
      whileHover={reduced?undefined:{scale:1.05}} whileTap={reduced?undefined:{scale:.95}}
      className="fixed bottom-[5.75rem] right-6 z-50 h-[3.25rem] rounded-full bg-black text-white shadow-lg flex items-center gap-2 px-4 focus-visible:ring-2 focus-visible:ring-accent hover:bg-accent motion-safe:transition-colors">
      <ShoppingBag size={20}/><motion.span key={items.length} initial={reduced?false:{scale:.7,opacity:.4}} animate={{scale:1,opacity:1}} className="min-w-5 text-center font-medium">{items.length}</motion.span>
      <span className="hidden sm:inline text-sm">Shortlist</span>
    </motion.button>
    <dialog ref={dialog} aria-labelledby="shortlist-title" onCancel={event=>{event.preventDefault();dismiss();}} onClick={e=>{if(e.target===dialog.current)dismiss();}} className="fixed inset-0 m-0 w-screen h-[100dvh] max-w-none max-h-none bg-transparent p-0 outline-none text-foreground backdrop:bg-black/35">
      {open&&<motion.section initial={reduced?false:{x:40,opacity:0,filter:"blur(4px)"}} animate={closing?{x:40,opacity:0,filter:"blur(4px)"}:{x:0,opacity:1,filter:"blur(0px)"}} transition={{duration:reduced?0:.26,ease:[.22,1,.36,1]}} onAnimationComplete={()=>{if(closing)finishClose();}}
        className="absolute right-3 top-3 bottom-3 w-[calc(100%-1.5rem)] sm:w-[min(30rem,calc(100%-1.5rem))] rounded-4xl bg-card-background shadow-2xl flex flex-col overflow-hidden border border-input-border">
        <header className="flex items-center justify-between gap-3 p-5 border-b border-input-border shrink-0">
          <div><p className="text-xs uppercase tracking-widest text-neutral-500">Your selection</p><h2 id="shortlist-title" className="text-3xl font-thin">Stone shortlist <span className="text-neutral-500">({items.length})</span></h2></div>
          <button type="button" onClick={dismiss} disabled={submitting} aria-label="Close shortlist" className="rounded-full p-3 bg-background hover:bg-black hover:text-white focus-visible:ring-2 focus-visible:ring-accent"><X size={20}/></button>
        </header>
        <div ref={scroll} className="overflow-y-auto min-h-0 flex-1 p-4">
          {step==="list"&&selectionWarning&&<div role="alert" className="mb-3 rounded-2xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">{selectionWarning}<button type="button" onClick={onDismissRequest} className="block mt-2 underline">Dismiss</button></div>}
          {step==="list"&&requestedItem&&<div role="alert" className="mb-3 rounded-2xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900"><p><strong>{requestedItem.name}</strong> has not been added. {items.length>=MAX_QUOTE_ITEMS?"Your shortlist is full. Remove one stone first.":"You now have room to add this stone."}</p><div className="flex flex-wrap gap-2 mt-3"><button type="button" disabled={items.length>=MAX_QUOTE_ITEMS} onClick={onAddRequested} className="rounded-full px-4 py-2 bg-black text-white disabled:opacity-40">Add requested stone</button><button type="button" onClick={onDismissRequest} className="rounded-full px-3 py-2 border border-amber-300">Keep existing selection</button></div></div>}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={reduced?false:{opacity:0,y:8,filter:"blur(3px)"}} animate={{opacity:1,y:0,filter:"blur(0px)"}} exit={reduced?{}:{opacity:0,y:-5,filter:"blur(3px)"}} transition={{duration:reduced?0:.18}} className="space-y-3">
              {step==="success"?<div role="status" className="flex flex-col items-center text-center gap-4 p-6">
                <div className="rounded-full bg-background p-5"><Check size={30}/></div><h3 className="text-3xl font-light">Inquiry received.</h3><p>Our team will be in touch about availability and pricing.</p>
                <button type="button" className="rounded-full bg-black text-white px-5 py-3" onClick={()=>{setStep("list");dismiss();}}>Done</button>
              </div>:step==="form"&&items.length?<><button type="button" onClick={()=>setStep("list")} disabled={submitting} className="rounded-full px-4 py-2 flex gap-2 items-center bg-background"><ArrowLeft size={16}/> Back to selected stones</button><ContactForm compact inlineFeedback onSubmitting={setSubmitting} items={items.map(({id,quantity,notes})=>({id,quantity,notes}))} onSuccess={()=>{setItems([]);setStep("success");}}/></>:
              items.length?items.map((item,index)=><motion.article key={item.id} initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{delay:reduced?0:Math.min(index,5)*.025}} className="bg-background rounded-3xl p-3 flex flex-col gap-3">
                <div className="flex gap-3 items-start">
                  <div className="h-20 w-20 rounded-2xl bg-white overflow-hidden shrink-0 grid place-items-center">{item.image_url?<img src={item.image_url} alt="" className="h-full w-full object-cover"/>:<ImageOff size={24}/>}</div>
                  <div className="flex-1 min-w-0"><p className="font-semibold text-lg break-words">{item.name}</p><p className="text-xs text-neutral-600">#{item.serial_number}</p>{item.details?.length?<p className="text-xs mt-2 text-neutral-600 break-words">{item.details.join(" · ")}</p>:null}</div>
                  <button type="button" aria-label={`Remove ${item.name}`} onClick={()=>setItems(items.filter(x=>x.id!==item.id))} className="p-2 rounded-full hover:bg-white"><X size={18}/></button>
                </div>
                <label className="text-sm flex flex-col gap-1">Quantity or dimensions (optional)<input className="bg-card-background border border-input-border rounded-xl px-3 py-2" value={item.quantity??""} maxLength={120} onChange={e=>change(item.id,"quantity",e.target.value)} placeholder="e.g. 30 sq ft or 2 slabs"/></label>
                <label className="text-sm flex flex-col gap-1">Stone notes (optional)<input className="bg-card-background border border-input-border rounded-xl px-3 py-2" value={item.notes??""} maxLength={300} onChange={e=>change(item.id,"notes",e.target.value)} placeholder="e.g. preferred thickness"/></label>
              </motion.article>):<div className="flex flex-col text-center items-center gap-4 p-6"><ShoppingBag size={38}/><h3 className="text-2xl">Nothing shortlisted yet.</h3><p className="text-sm text-neutral-600">Add stones from the catalogue. Your selection stays on this browser.</p><button type="button" onClick={dismiss} className="rounded-full bg-black text-white px-5 py-3">Browse stones</button></div>}
            </motion.div>
          </AnimatePresence>
        </div>
        {step==="list"&&items.length>0&&<footer className="p-4 border-t border-input-border shrink-0 space-y-2"><p className="text-xs text-neutral-600">One inquiry for all selected stones. No payment required.</p><button type="button" disabled={!!requestedItem} onClick={()=>setStep("form")} className="w-full disabled:opacity-40 rounded-full bg-black text-white py-4 px-5 flex items-center justify-between font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-accent">Send Inquiry <ArrowRight size={20}/></button></footer>}
      </motion.section>}
    </dialog>
  </>,document.body);
}
