"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Archive, ArchiveRestore, Inbox, Mail, MailOpen, RefreshCw, Search, Trash2, X, Phone } from "lucide-react";
import revealStyles from "@/components/ui/skeleton/Skeleton.module.css";
import StyledCheckbox from "@/components/ui/StyledCheckbox";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAlert } from "@/components/ui/AlertProvider";
import { MessageRowSkeleton } from "@/components/admin/messages/MessageRowSkeleton";
import WhatsAppInquiryShare from "@/components/admin/messages/WhatsAppInquiryShare";
import NotificationMailActions from "@/components/admin/messages/NotificationMailActions";
import { createSupabaseClient } from "@/lib/supabase/client";
import { actionLabel, eligible, inboxViews, matchesView, mergeRows, type InboxAction, type InboxView } from "@/lib/admin/inbox";
import type { QuoteItem } from "@/lib/inquiry/validation";

type Message = {
  id: string; name: string; email: string; phone?: string | null; message: string;
  status: string; created_at: string; deleted_at?: string | null;
  quote_items?: QuoteItem[] | null; notification_status?: string | null;
  notification_message_id?: string | null; notification_mailbox_provider?: string | null;
};
const PAGE_SIZE=20;
const pill="rounded-full border border-badge-border px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none hover:bg-input-background disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent";
const icons = { inbox:Inbox, unread:Mail, archived:Archive, bin:Trash2 };
const actions: Record<InboxView,InboxAction[]> = {
  inbox:["mark-read","mark-unread","archive","delete"],
  unread:["mark-read","archive","delete"],
  archived:["unarchive","delete"],
  bin:["restore","permanent-delete"],
};
const names: Record<InboxView,string> = {inbox:"Inbox",unread:"Unread",archived:"Archived",bin:"Bin"};
const emptyText: Record<InboxView,string> = {inbox:"No inquiries yet. New website inquiries will appear here.",unread:"You're all caught up.",archived:"No archived inquiries.",bin:"Your bin is empty."};

export default function MessagesClient() {
  const showAlert=useAlert();
  const alertRef=useRef(showAlert);alertRef.current=showAlert;
  const [view,setView]=useState<InboxView>("inbox");
  const [search,setSearch]=useState("");
  const [rows,setRows]=useState<Message[]>([]);
  const [detail,setDetail]=useState<Message|null>(null);
  const [selected,setSelected]=useState<Set<string>>(new Set());
  const [unread,setUnread]=useState(0);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [hasMore,setHasMore]=useState(false);
  const [busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState<{action:InboxAction; ids:string[]}|null>(null);
  const [revision,setRevision]=useState(0);
  const generation=useRef(0);
  const controller=useRef<AbortController|null>(null);
  const cursor=useRef<{created_at:string;id:string}|null>(null);
  const actionLock=useRef(false);
  const opener=useRef<HTMLElement|null>(null);
  const detailClose=useRef<HTMLButtonElement|null>(null);
  const [mobile,setMobile]=useState(false);
  const [loadMoreBusy,setLoadMoreBusy]=useState(false);

  const load=useCallback(async (append=false) => {
    if (append && (!cursor.current || controller.current || !hasMore)) return;
    controller.current?.abort();
    const abort=new AbortController();
    controller.current=abort;
    const requestId=++generation.current;
    if (append) setLoadMoreBusy(true); else setLoading(true);
    setError("");
    try {
      const params=new URLSearchParams({limit:String(PAGE_SIZE),view});
      if (search.trim()) params.set("q",search.trim().slice(0,200));
      if (append && cursor.current) {
        params.set("cursorCreatedAt",cursor.current.created_at); params.set("cursorId",cursor.current.id);
      }
      const response=await fetch(`/api/admin/messages/list?${params}`,{signal:abort.signal,cache:"no-store"});
      const result=await response.json();
      if (!response.ok) throw new Error("Could not load inquiries.");
      if (requestId!==generation.current) return;
      const next: Message[]=Array.isArray(result.entries)?result.entries:[];
      setRows(previous=>append?mergeRows(previous,next):next);
      setHasMore(!!result.hasMore); setUnread(result.unreadCount??0);
      if(next.length) cursor.current=next[next.length-1];
      else if(!append) cursor.current=null;
      setDetail(previous=>previous ? next.find(row=>row.id===previous.id)??previous : null);
      if (!append) setSelected(previous=>new Set(next.filter(row=>previous.has(row.id)).map(row=>row.id)));
    } catch(err) {
      if (requestId===generation.current && !abort.signal.aborted) setError(err instanceof Error?err.message:"Could not load inquiries.");
    } finally {
      if(requestId===generation.current){setLoading(false);setLoadMoreBusy(false);controller.current=null;}
    }
  },[view,search,hasMore]);

  useEffect(()=>{
    controller.current?.abort(); controller.current=null; ++generation.current;
    cursor.current=null; setRows([]);setHasMore(false);setLoading(true);
    const timer=setTimeout(()=>void load(),250);
    return ()=>{clearTimeout(timer);controller.current?.abort();controller.current=null;++generation.current;};
    // hasMore is only a guard for manual pagination, never a reason to reset the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[view,search,revision]);

  // A push notification points to the specific inquiry, not just the newest page.
  useEffect(()=>{
    const id=new URLSearchParams(window.location.search).get("inquiry");
    if(!id)return;
    const abort=new AbortController();
    void fetch("/api/admin/messages/detail?requestId="+encodeURIComponent(id),{cache:"no-store",signal:abort.signal})
      .then(async res=>{if(!res.ok)throw new Error("This inquiry is no longer available.");return res.json();})
      .then(result=>{if(result.entry&&!abort.signal.aborted)setDetail(result.entry);})
      .catch(err=>{if(!abort.signal.aborted)alertRef.current(err.message,"error");});
    return()=>abort.abort();
  },[]);

  // On authenticated realtime changes, reflect rows by current view and trigger count refresh.
  const realtimeRef=useRef({view,search});
  realtimeRef.current={view,search};
  useEffect(()=>{
    const supabase=createSupabaseClient();
    const channel=supabase.channel("contact_messages_realtime").on("postgres_changes",{event:"*",schema:"public",table:"contact_messages"},payload=>{
      const {view:currentView,search:currentSearch}=realtimeRef.current;
      const next=payload.new as Message;
      const id=(payload.old as {id?:string}).id??next?.id;
      if(payload.eventType==="DELETE"){
        setRows(previous=>previous.filter(row=>row.id!==id));
        setDetail(previous=>previous?.id===id?null:previous);
      } else if(next?.id && !currentSearch.trim()){
        setRows(previous=>matchesView(next,currentView)
          ? previous.some(row=>row.id===next.id)?mergeRows(previous,[next]):[next,...previous]
          : previous.filter(row=>row.id!==next.id));
        setDetail(previous=>previous?.id===next.id?next:previous);
      }
      void fetch("/api/admin/messages/unread-count",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(result=>{if(result)setUnread(result.count??0);}).catch(()=>{});
    }).subscribe();
    return ()=>{void supabase.removeChannel(channel);};
  },[]);
  useEffect(()=>{
    const media=window.matchMedia("(max-width: 767px)");
    const update=()=>setMobile(media.matches);update();media.addEventListener("change",update);
    return()=>media.removeEventListener("change",update);
  },[]);
  useEffect(()=>{
    if(!mobile||!detail)return;
    const previous=document.body.style.overflow; document.body.style.overflow="hidden";
    detailClose.current?.focus();
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){setDetail(null);opener.current?.focus();}};
    window.addEventListener("keydown",escape);
    return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",escape);};
  },[mobile,detail?.id]);

  const selectedRows=useMemo(()=>rows.filter(row=>selected.has(row.id)),[rows,selected]);
  const all=rows.length>0&&selectedRows.length===Math.min(rows.length,100);
  function changeView(next:InboxView){setView(next);setDetail(null);setSelected(new Set());}
  function changeSearch(next:string){setSearch(next);setDetail(null);setSelected(new Set());}
  function toggle(id:string){setSelected(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else if(next.size<100)next.add(id);return next;});}
  function closeDetail(){setDetail(null);if(new URLSearchParams(window.location.search).has("inquiry"))window.history.replaceState(window.history.state,"",window.location.pathname);opener.current?.focus();}
  async function markOrMutate(action:InboxAction, ids:string[], quiet=false){
    if(actionLock.current||!ids.length)return;
    actionLock.current=true;setBusy(true);
    try{
      const response=await fetch(`/api/admin/messages/${action==="permanent-delete"?"delete-permanent":action}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ids})});
      const result=await response.json().catch(()=>null);
      if(!response.ok)throw new Error(result?.error||"Unable to update inquiry.");
      const updated:Message[]=Array.isArray(result?.entries)?result.entries:[];
      const changes=new Map(updated.map(row=>[row.id,row]));
      const changedIds=new Set(action==="permanent-delete"?(result?.ids??[]):updated.map(row=>row.id));
      setRows(previous=>previous.flatMap(row=>{
        if(!changedIds.has(row.id))return[row];
        if(action==="permanent-delete")return[];
        const next=changes.get(row.id);
        return next&&matchesView(next,view)?[next]:[];
      }));
      setDetail(previous=>{
        if(!previous||!changedIds.has(previous.id))return previous;
        if(action==="permanent-delete"||action==="delete"||action==="archive"||action==="restore"||action==="unarchive")return null;
        return changes.get(previous.id)??previous;
      });
      setSelected(previous=>new Set([...previous].filter(id=>!changedIds.has(id))));
      if(typeof result?.unreadCount==="number")setUnread(result.unreadCount);
      setConfirm(null);
      if(!quiet)showAlert(changedIds.size? `${changedIds.size} inquiry update${changedIds.size===1?"":"s"} saved`:"No matching inquiries changed","success");
    }catch(err){showAlert(err instanceof Error?err.message:"Action failed. Please retry.","error");}
    finally{actionLock.current=false;setBusy(false);}
  }
  function request(action:InboxAction, records:Message[]){
    const ids=records.filter(row=>eligible(row,action)).map(row=>row.id);
    if(!ids.length)return;
    if(action==="permanent-delete"||action==="delete"){setConfirm({action,ids});return;}
    void markOrMutate(action,ids);
  }
  function open(row:Message,event:React.MouseEvent<HTMLButtonElement>){
    opener.current=event.currentTarget;setDetail(row);
    if(row.status==="new"&&!row.deleted_at)void markOrMutate("mark-read",[row.id],true);
  }

  return <section className="flex flex-col gap-3 p-1 md:p-3 h-[-webkit-fill-available] min-h-0">
    <div className="flex items-center justify-between gap-2"><h1 className="text-5xl md:text-7xl font-light py-1">Inquiries</h1><button className={pill} aria-label="Refresh inquiries" disabled={loading||busy} onClick={()=>setRevision(n=>n+1)}><RefreshCw className="h-5 w-5"/></button></div>
    <div className="flex gap-3 h-full min-h-0">
      <div className="w-full md:w-[42%] lg:w-[38%] max-w-xl flex flex-col gap-3 min-h-0">
        <div aria-label="Inquiry folders" className="flex flex-wrap gap-1 bg-input-background rounded-3xl p-1">
          {inboxViews.map(v=>{const Icon=icons[v];return <button key={v} aria-pressed={view===v} className={`flex-1 flex justify-center items-center gap-1 text-sm rounded-full px-2 py-3 ${view===v?"bg-black text-white":"hover:bg-card-background"}`} onClick={()=>changeView(v)} disabled={busy}><Icon size={16}/>{names[v]}{v==="unread"&&unread>0&&<span className="text-xs">({unread})</span>}</button>;})}
        </div>
        <label className="relative"><span className="sr-only">Search inquiries</span><input value={search} maxLength={200} disabled={busy} onChange={e=>changeSearch(e.target.value)} placeholder="Search name, email or message" className="w-full border border-input-border bg-input-background rounded-full px-4 py-3 pr-10 focus-visible:outline-2 focus-visible:outline-accent"/><Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"/></label>
        <div className="border border-badge-border bg-white rounded-3xl flex flex-col min-h-0 flex-1 overflow-hidden">
          <div className="flex gap-2 flex-wrap items-center border-b border-badge-border p-3">
            <label className="flex gap-2 items-center text-sm"><StyledCheckbox checked={all} disabled={!rows.length||loading||busy} indeterminate={selectedRows.length>0&&!all} onChange={()=>setSelected(all?new Set():new Set(rows.slice(0,100).map(row=>row.id)))}/>{selectedRows.length?`${selectedRows.length} selected`:rows.length>100?"Select first 100":"Select all"}</label>
            {!!selectedRows.length&&<><button className={pill} onClick={()=>setSelected(new Set())}>Clear</button>{actions[view].map(action=><button key={action} onClick={()=>request(action,selectedRows)} disabled={busy||!selectedRows.some(row=>eligible(row,action))} className={`${pill} ${action.includes("delete")?"text-rose-600":""}`}>{actionLabel(action)}</button>)}</>}
          </div>
          <div className="flex-1 overflow-y-auto">
            {loading&&!rows.length&&<div className="p-2 space-y-2">{Array.from({length:5},(_,i)=><MessageRowSkeleton key={i}/>)}</div>}
            {error&&<div role="alert" className="p-6 text-center flex flex-col gap-3 items-center">{error}<button className={pill} onClick={()=>void load(rows.length>0)}>Retry</button></div>}
            {!loading&&!error&&!rows.length&&<div className="p-8 text-center flex flex-col items-center gap-4"><img src={view==="bin"?"/empty-bin.svg":"/no-messages.svg"} alt="" className="max-h-36"/><p>{search.trim()?"No matching inquiries. Try another search.":emptyText[view]}</p>{search&&<button className={pill} onClick={()=>changeSearch("")}>Clear search</button>}</div>}
            {rows.map((row,index)=><div key={row.id} style={{animationDelay:`${Math.min(index,5)*20}ms`}} className={`${revealStyles.reveal} flex items-center gap-3 border-b border-badge-border p-3 ${detail?.id===row.id?"bg-input-background":"hover:bg-gray-50"}`}>
              <StyledCheckbox aria-label={`Select inquiry from ${row.name}`} checked={selected.has(row.id)} disabled={busy||(!selected.has(row.id)&&selectedRows.length>=100)} onChange={()=>toggle(row.id)}/>
              <button type="button" aria-current={detail?.id===row.id?"true":undefined} onClick={event=>open(row,event)} className="flex-1 min-w-0 text-left rounded-lg focus-visible:outline-2 focus-visible:outline-accent">
                <span className="flex justify-between gap-2 items-center"><span className={`truncate ${row.status==="new"?"font-semibold":"font-medium"}`}>{row.status==="new"&&<span className="inline-block w-2 h-2 rounded-full bg-accent mr-2"/>}{row.name}</span><time dateTime={row.created_at} className="text-xs shrink-0 opacity-60">{new Date(row.created_at).toLocaleDateString()}</time></span>
                <span className="block text-xs truncate opacity-70">{row.email}</span>
                {!!row.quote_items?.length&&<span className="text-xs rounded-full bg-badge-background px-2 py-1 mt-1 inline-block">Quote · {row.quote_items.length} stones</span>}
              </button>
            </div>)}
            {hasMore&&!error&&<div className="p-3 text-center"><button disabled={loadMoreBusy||loading||busy} className={pill} onClick={()=>void load(true)}>{loadMoreBusy?"Loading…":"Load more inquiries"}</button></div>}
          </div>
        </div>
      </div>
      <div className={`${detail?"fixed inset-x-3 top-22 bottom-3 z-40 flex md:static md:flex-1":"hidden md:flex md:flex-1"} flex-col min-w-0 rounded-3xl border border-badge-border bg-white overflow-hidden`}>
        {detail?<><header className="flex justify-between items-center border-b border-badge-border p-4"><span className="text-sm font-medium">Inquiry details</span><button ref={detailClose} aria-label="Close inquiry" onClick={closeDetail} className={pill}><X size={18}/></button></header>
          <div key={detail.id} className={`${revealStyles.reveal} overflow-y-auto flex-1 p-4 md:p-6 space-y-5`}>
            <div><h2 className="text-3xl md:text-4xl font-light break-words">{detail.name}</h2><time className="text-sm opacity-70" dateTime={detail.created_at}>{new Date(detail.created_at).toLocaleString()}</time></div>
            <div className="flex flex-wrap gap-2"><span className={`${pill} flex gap-2 items-center break-all select-all`}><Mail size={16}/>{detail.email}</span>{detail.phone&&<a className={`${pill} flex gap-2 items-center`} href={`tel:${detail.phone}`}><Phone size={16}/>{detail.phone}</a>}</div>
            <div className="flex flex-wrap gap-2">{actions[detail.deleted_at?"bin":detail.status==="archived"?"archived":"inbox"].filter(action=>eligible(detail,action)).map(action=><button key={action} disabled={busy} className={`${pill} ${action.includes("delete")?"text-rose-600":""}`} onClick={()=>request(action,[detail])}>{actionLabel(action)}</button>)}</div>
            {!!detail.quote_items?.length&&<section className="space-y-2"><h3 className="text-xl font-medium">Quote request · {detail.quote_items.length} stones</h3>{detail.quote_items.map(item=><div key={item.id} className="rounded-2xl border border-badge-border bg-input-background p-4 break-words"><p className="font-medium">{item.name} <span className="opacity-70">#{item.serial_number}</span></p>{item.quantity&&<p className="text-sm">Quantity / size: {item.quantity}</p>}{item.notes&&<p className="text-sm">Notes: {item.notes}</p>}</div>)}</section>}
            {detail.notification_status&&<p className="text-sm rounded-2xl bg-input-background p-3">Email notification: {detail.notification_status==="sent"?"Sent":detail.notification_status==="admin_sent"?"Team notified; customer confirmation incomplete":detail.notification_status==="failed"?"Delivery failed; inquiry safely saved":"Pending"}</p>}
            <WhatsAppInquiryShare key={`share-${detail.id}`} inquiry={detail}/>
            <NotificationMailActions key={detail.id} inquiryId={detail.id} email={detail.email} name={detail.name} quoteCount={detail.quote_items?.length??0} status={detail.notification_status} messageId={detail.notification_message_id} provider={detail.notification_mailbox_provider} createdAt={detail.created_at} />
            <section className="border-t border-badge-border pt-4"><h3 className="text-lg font-medium mb-2">Message / project notes</h3><p className="whitespace-pre-wrap break-words">{detail.message||"No additional notes."}</p></section>
          </div></>:<div className="flex flex-1 flex-col items-center justify-center gap-6 text-center p-8"><img src="/no-detail.svg" alt="" className="max-h-40"/><p className="text-2xl font-light">{rows.length?"Select an inquiry to view its details":"No inquiry selected"}</p><p className="text-sm opacity-70">Messages, stone requests and customer contact details appear here.</p></div>}
      </div>
    </div>
    <ConfirmDialog open={!!confirm} title={confirm?actionLabel(confirm.action):"Confirm"} description={confirm?.action==="permanent-delete"?`Permanently delete ${confirm.ids.length} selected inquiries? This cannot be undone.`:`Move ${confirm?.ids.length??0} inquiries to the bin? You can restore them later.`} confirmText={confirm?.action==="permanent-delete"?"Delete permanently":"Move to bin"} cancelText="Cancel" confirmVariant="danger" loading={busy} onConfirm={()=>{if(confirm)void markOrMutate(confirm.action,confirm.ids);}} onCancel={()=>{if(!busy)setConfirm(null);}}/>
  </section>;
}
