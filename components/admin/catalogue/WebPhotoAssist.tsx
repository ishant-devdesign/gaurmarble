"use client";
import {useEffect,useRef,useState} from "react";
import {approvedStoredPhotoUrl,type PhotoSource} from "@/lib/catalogue/photo-assist";
import {WEB_PHOTO_BYTES,WEB_PHOTO_EDGE,readBounded,stripCanvasJpegMetadata,type WebPhotoReferences} from "@/lib/catalogue/web-photo-assist";
import type {PhotoAssistPatch} from "./PhotoAssistPanel";
const action="rounded-full min-h-12 border border-input-border bg-white px-4 py-2 text-base lg:text-sm font-medium disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent";
async function resizedPhoto(source:PhotoSource,signal:AbortSignal){
 let blob:Blob;
 if(typeof source==="string"){
  const approved=approvedStoredPhotoUrl(source);if(!approved)throw Error("Only your catalogue photos can be used.");
  const r=await fetch(approved,{signal,credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});
  if(!r.ok||!r.headers.get("content-type")?.startsWith("image/"))throw Error("Your catalogue photo could not be read.");
  const bytes=await readBounded(r.body,5*1024*1024);blob=new Blob([new Uint8Array(bytes)],{type:r.headers.get("content-type")!});
 }else blob=source;
 if(blob.size>10*1024*1024)throw Error("Choose a smaller photo for web lookup.");
 const url=URL.createObjectURL(blob);
 try{
  const image=new Image();image.src=url;await image.decode();signal.throwIfAborted();
  const scale=Math.min(1,WEB_PHOTO_EDGE/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Photo resizing is unavailable.");
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.82,.65,.5]){const result=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));signal.throwIfAborted();if(result&&result.size<=WEB_PHOTO_BYTES){const stripped=stripCanvasJpegMetadata(new Uint8Array(await result.arrayBuffer()));signal.throwIfAborted();return new Blob([new Uint8Array(stripped)],{type:"image/jpeg"})}}
  throw Error("Photo could not be resized safely.");
 }finally{URL.revokeObjectURL(url)}
}
export default function WebPhotoAssist({source,onApply}:{source:PhotoSource|null;onApply:(patch:PhotoAssistPatch)=>void}){
 const [available,setAvailable]=useState<boolean|null>(null),[optIn,setOptIn]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[results,setResults]=useState<WebPhotoReferences|null>(null),[name,setName]=useState(""),[description,setDescription]=useState(""),[confirmed,setConfirmed]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{const c=new AbortController();fetch("/api/admin/catalogue/web-photo",{signal:c.signal,cache:"no-store"}).then(r=>r.ok?r.json():null).then(v=>{if(!c.signal.aborted)setAvailable(v?.available===true)}).catch(()=>{if(!c.signal.aborted)setAvailable(false)});return()=>c.abort()},[]);
 useEffect(()=>{request.current?.abort();request.current=null;setBusy(false);setOptIn(false);setError("");setResults(null);setName("");setDescription("");setConfirmed(false);return()=>request.current?.abort()},[source]);
 async function lookup(){
  if(!available||!source||!optIn||busy)return;
  const c=new AbortController();request.current=c;setBusy(true);setOptIn(false);setError("");setResults(null);setName("");setDescription("");setConfirmed(false);
  try{
   const photo=await resizedPhoto(source,c.signal);c.signal.throwIfAborted();
   const r=await fetch("/api/admin/catalogue/web-photo",{method:"POST",headers:{"Content-Type":"image/jpeg","x-gaur-photo-consent":"send-resized-photo"},body:photo,signal:c.signal,cache:"no-store"});
   if(!r.ok){const v=await r.json().catch(()=>null);throw Error(typeof v?.error==="string"?v.error:"Web lookup unavailable.")}
   const v=await r.json();if(!c.signal.aborted)setResults(v.result);
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:"Web lookup unavailable.")}
  finally{if(request.current===c){request.current=null;setBusy(false)}}
 }
 return <div className="border-t border-input-border pt-3 space-y-3" aria-label="Optional web photo lookup">
  <h4 className="font-medium text-sm">Optional web photo lookup</h4>
  <p className="text-sm text-neutral-600">Use Google Cloud Vision to find online visual references, not to identify the exact stone. Local photo assist and manual details always remain available.</p>
  {available!==true?<p className="text-xs text-neutral-600">{available===null?"Checking availability…":"Web lookup is disabled or not configured. Continue with local photo assist or enter details manually."}</p>:<>
   <p className="text-xs text-neutral-700">Only one resized, metadata-free JPEG of your selected stone photo is sent through our server to Google when you explicitly request it. Do not submit customer information or photos you do not own. This may consume a billed API request.</p>
   <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={optIn} disabled={!source||busy} onChange={e=>setOptIn(e.target.checked)} className="mt-1 h-4 w-4 shrink-0"/>I agree to send this resized photo to Google for this lookup.</label>
   <button type="button" className={action} disabled={!source||!optIn||busy} onClick={()=>void lookup()}>{busy?"Looking up references…":"Search the web with this photo"}</button>
   {busy&&<button type="button" className={action} onClick={()=>{request.current?.abort();request.current=null;setBusy(false)}}>Cancel lookup</button>}
   {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
   {results&&<div className="rounded-2xl border border-input-border bg-white p-3 space-y-3 min-w-0">
    <p className="text-xs text-neutral-700">These suggestions and links are unverified. Similar appearance does not prove material, name, finish, origin, thickness or dimensions. External links open only when clicked; no outside image is imported.</p>
    <h5 className="text-sm font-medium">Possible search terms</h5>
    {results.entities.length?<div className="flex flex-wrap gap-2">{results.entities.map(e=><button type="button" key={e} className={action+" break-words max-w-full"} onClick={()=>{setName(e);setConfirmed(false)}}>{e}</button>)}</div>:<p className="text-xs">No candidate names found.</p>}
    <h5 className="text-sm font-medium">Source pages</h5>
    {results.pages.length?<ul className="space-y-2 text-sm">{results.pages.map(p=><li key={p.url}><a className="underline break-all" href={p.url} target="_blank" rel="noopener noreferrer nofollow">{p.title}</a></li>)}</ul>:<p className="text-xs">No matching source pages found.</p>}
    <h5 className="text-sm font-medium">Visually similar image links</h5>
    {results.similar.length?<ul className="space-y-2 text-sm">{results.similar.map(u=><li key={u}><a className="underline break-all" href={u} target="_blank" rel="noopener noreferrer nofollow">View reference at {new URL(u).hostname}</a></li>)}</ul>:<p className="text-xs">No visually similar images found.</p>}
    <div className="space-y-2 border-t border-input-border pt-3">
     <label className="block text-sm">Reviewed candidate name<input className="block w-full rounded-xl border border-input-border p-2 mt-1" value={name} maxLength={160} onChange={e=>{setName(e.target.value);setConfirmed(false)}}/></label>
     <label className="block text-sm">Your verified description (optional)<textarea className="block w-full rounded-xl border border-input-border p-2 mt-1" value={description} maxLength={2000} rows={3} onChange={e=>{setDescription(e.target.value);setConfirmed(false)}}/></label>
     <label className="flex gap-2 text-sm items-start"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} className="mt-1 h-4 w-4 shrink-0"/>I independently checked these details for the actual stone.</label>
     <button type="button" className={action} disabled={!confirmed||(!name.trim()&&!description.trim())} onClick={()=>{onApply({...(name.trim()?{title:name.trim()}:{}),...(description.trim()?{description:description.trim()}:{})});setConfirmed(false)}}>Apply my reviewed details</button>
     <p className="text-xs text-neutral-600">No tags are applied automatically. Confirm the real stone classifications in the normal editor.</p>
    </div>
   </div>}
  </>}
 </div>
}
