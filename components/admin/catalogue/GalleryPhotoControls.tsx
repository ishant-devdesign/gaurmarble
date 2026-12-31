"use client";
import { ChevronLeft,ChevronRight,Star,X } from 'lucide-react';
import type {GalleryPhoto} from '@/lib/catalogue/gallery';
import {MAX_STONE_PHOTOS} from '@/lib/catalogue/gallery';
export default function GalleryPhotoControls({photos,onStar,onRemove,onMove,busy}:{photos:GalleryPhoto[];onStar:(key:string)=>void;onRemove:(key:string)=>void;onMove:(key:string,direction:-1|1)=>void;busy?:boolean}){
 if(!photos.length)return null;
 const action='inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-badge-border bg-white hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-35';
 return <section aria-label="Stone gallery" data-admin-gallery className="min-w-0 flex flex-col gap-3 rounded-3xl bg-input-background border border-badge-border p-3">
  <div className="flex items-center justify-between gap-2"><p className="text-base font-medium">Photos</p><p role="status" className="text-sm text-neutral-600">{photos.length} of {MAX_STONE_PHOTOS}</p></div>
  <p className="text-sm text-neutral-600">Star the photo for the catalogue card. Other photos appear on the stone details page in this order. Photos are uploaded only when you save the stone.</p>
  <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
   {photos.map((photo,index)=><li className="min-w-0 rounded-2xl border border-badge-border p-2 bg-white flex gap-2 items-center sm:flex-col sm:items-stretch" key={photo.key}>
    <img src={photo.url} alt={`Stone photo ${index+1}`} width={160} height={160} className="shrink-0 aspect-square w-20 sm:w-full rounded-xl object-cover"/>
    <div className="min-w-0 flex-1 flex flex-col gap-1"><p className="text-xs font-medium px-1">{index===0?'★ Card photo':`Photo ${index+1}`}</p>
    <div className="flex flex-wrap gap-1">
     <button type="button" aria-label={`Use photo ${index+1} as card photo`} aria-pressed={index===0} title={index===0?'Card photo':'Make card photo'} disabled={busy||index===0} onClick={()=>onStar(photo.key)} className={`${action} ${index===0?'!bg-black !text-white !opacity-100':''}`}><Star size={18} fill={index===0?'currentColor':'none'}/></button>
     {index>0&&photos.length>2&&<><button type="button" aria-label={`Move photo ${index+1} earlier`} disabled={busy||index===1} className={action} onClick={()=>onMove(photo.key,-1)}><ChevronLeft size={20}/></button><button type="button" aria-label={`Move photo ${index+1} later`} disabled={busy||index===photos.length-1} className={action} onClick={()=>onMove(photo.key,1)}><ChevronRight size={20}/></button></>}
     <button type="button" aria-label={`Remove photo ${index+1}`} title="Remove from stone gallery (the file is retained)" disabled={busy} onClick={()=>onRemove(photo.key)} className={action}><X size={19}/></button>
    </div></div>
   </li>)}
  </ol>
 </section>;
}
