"use client";
import { useEffect,useRef,useState } from 'react';
import { chooseCover,moveGalleryPhoto,storedGalleryPhotos,savePhotoGallery,MAX_STONE_PHOTOS, type GalleryBase,type GalleryCheckpoint,type GalleryPhoto } from '@/lib/catalogue/gallery';
export function usePhotoGallery(){
 const [photos,setPhotos]=useState<GalleryPhoto[]>([]);
 const current=useRef<GalleryPhoto[]>([]),objectUrls=useRef(new Set<string>());
 const checkpoint=useRef<GalleryCheckpoint>({base:{cover:null,urls:[]},uploaded:new Map()});
 function change(next:GalleryPhoto[]){current.current=next;setPhotos(next);}
 useEffect(()=>()=>{for(const url of objectUrls.current)URL.revokeObjectURL(url);objectUrls.current.clear();},[]);
 function load(base:GalleryBase){checkpoint.current={base,uploaded:new Map()};change(storedGalleryPhotos(base));}
 async function add(file:File){
   if(current.current.length>=MAX_STONE_PHOTOS)throw new Error('You can add up to six photos.');
   const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
   const fingerprint=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
   if(current.current.some(photo=>photo.fingerprint===fingerprint))throw new Error('This photo is already selected.');
   const url=URL.createObjectURL(file);objectUrls.current.add(url);
   change([...current.current,{key:crypto.randomUUID(),url,file,fingerprint}]);
 }
 function remove(key:string){const photo=current.current.find(p=>p.key===key);if(photo?.file){URL.revokeObjectURL(photo.url);objectUrls.current.delete(photo.url);}change(current.current.filter(p=>p.key!==key));}
 function star(key:string){change(chooseCover(current.current,key));}
 function move(key:string,direction:-1|1){change(moveGalleryPhoto(current.current,key,direction));}
 async function save(entryId:string){
   return savePhotoGallery(entryId,current.current,checkpoint.current,{
    upload:async (id,file)=>{
      const res=await fetch('/api/admin/catalogue/gallery/upload?entryId='+encodeURIComponent(id),{method:'POST',headers:{'Content-Type':file.type},body:file});
      const result=await res.json().catch(()=>null);if(!res.ok||typeof result?.imageUrl!=='string'||!result.imageUrl)throw new Error(result?.error||'Photo upload failed');return result.imageUrl;
    },
    commit:async (id,base,urls)=>{
      const res=await fetch('/api/admin/catalogue/gallery',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({entryId:id,expectedCover:base.cover,expectedUrls:base.urls,photoUrls:urls})});
      const result=await res.json().catch(()=>null);
      if(!res.ok||result?.success!==true||result.imageUrl!==urls[0]||JSON.stringify(result.photoUrls)!==JSON.stringify(urls))throw new Error(result?.error||'Unable to save photo gallery');
    },
   });
 }
 return {photos,primary:photos[0]??null,load,add,remove,star,move,save};
}
