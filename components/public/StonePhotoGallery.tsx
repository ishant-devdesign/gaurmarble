"use client";
import {useState} from 'react';
import {ChevronLeft,ChevronRight,ImageOff} from 'lucide-react';
export default function StonePhotoGallery({name,photos}:{name:string;photos:string[]}){
 const [selected,setSelected]=useState(0);
 const active=Math.min(selected,Math.max(photos.length-1,0));
 if(!photos.length)return <div className="aspect-square flex h-full items-center justify-center gap-2 rounded-4xl bg-card-background"><ImageOff/> Image unavailable</div>;
 const move=(direction:number)=>setSelected(index=>(index+direction+photos.length)%photos.length);
 return <section aria-label={`${name} photo gallery`} className="min-w-0 flex flex-col gap-3" data-stone-gallery>
   <div className="relative aspect-square overflow-hidden rounded-4xl bg-card-background">
    <img key={photos[active]} src={photos[active]} alt={active===0?`${name} stone surface`:`${name} additional view ${active+1}`} width={1024} height={1024} fetchPriority={active===0?'high':'auto'} className="h-full w-full object-contain"/>
    {photos.length>1&&<><button type="button" aria-label="Previous photo" onClick={()=>move(-1)} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/95 shadow-md border border-badge-border h-12 w-12 flex items-center justify-center focus-visible:ring-2 focus-visible:ring-accent"><ChevronLeft size={22}/></button><button type="button" aria-label="Next photo" onClick={()=>move(1)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/95 shadow-md border border-badge-border h-12 w-12 flex items-center justify-center focus-visible:ring-2 focus-visible:ring-accent"><ChevronRight size={22}/></button><p role="status" className="absolute right-3 bottom-3 rounded-full bg-black/75 text-white text-sm px-4 py-2">{active+1} of {photos.length}</p></>}
   </div>
   {photos.length>1&&<div className="grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Choose a gallery photo" onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}}}>{photos.map((url,i)=><button type="button" key={url} aria-label={`Show photo ${i+1}${i===0?', card photo':''}`} aria-pressed={i===active} onClick={()=>setSelected(i)} className={`min-w-0 overflow-hidden rounded-2xl aspect-square border-2 focus-visible:ring-2 focus-visible:ring-accent ${i===active?'border-black ring-1 ring-black':'border-transparent opacity-75 hover:opacity-100'}`}><img src={url} alt="" width={160} height={160} loading="lazy" className="w-full h-full object-cover"/></button>)}</div>}
 </section>;
}
