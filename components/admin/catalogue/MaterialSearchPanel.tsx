"use client";

import {useEffect,useRef,useState} from "react";
import {Search,ExternalLink} from "lucide-react";
import StyledCheckbox from "@/components/ui/StyledCheckbox";
import {validateMaterialQuery,type MaterialSearchResult} from "@/lib/catalogue/material-search";
import {descriptionVariant,groupKind,materialConflict,selectedMaterialNames,type TagGroup} from "@/lib/catalogue/photo-assist";
import {appendMaterialNote,findMaterialReference} from "@/lib/catalogue/material-reference";
import {reviewedReferenceTags} from "@/lib/catalogue/reviewed-reference-tags";
import type {PhotoAssistPatch} from "./PhotoAssistPanel";

const button="rounded-full min-h-12 border border-input-border bg-white px-4 py-2 text-base lg:text-sm font-medium hover:bg-input-background disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent";

export default function MaterialSearchPanel({title,description,selectedTagIds,groups,onApply}:{title:string;description:string;selectedTagIds:string[];groups:TagGroup[];onApply:(patch:PhotoAssistPatch)=>void}){
 const [results,setResults]=useState<MaterialSearchResult[]|null>(null);
 const [source,setSource]=useState<MaterialSearchResult|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const [chosen,setChosen]=useState<string[]>([]);
 const [draft,setDraft]=useState(""),[reviewed,setReviewed]=useState(false);
 const [materialReviewed,setMaterialReviewed]=useState(false);
 const [optIn,setOptIn]=useState(false);
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const query=validateMaterialQuery(title);
 // Only actual material/color/pattern/application taxonomy may be suggested;
 // location, finish, thickness, dimensions, and source claims are never inferred.
 const permitted=groups.filter(group=>["material","color","pattern","application"].includes(groupKind(group.name)??""));
 const candidates=reviewedReferenceTags(title+" "+(source?.title??""),source?.snippet??"",permitted);
 const materialGroups=groups.filter(group=>groupKind(group.name)==="material");
 const removeIds=materialGroups.filter(group=>group.tags.some(tag=>chosen.includes(tag.id))).flatMap(group=>group.tags.filter(tag=>selectedTagIds.includes(tag.id)&&!chosen.includes(tag.id)).map(tag=>tag.id));
 const effectiveIds=[...new Set([...selectedTagIds,...chosen])].filter(id=>!removeIds.includes(id));
 const conflict=materialConflict(title,effectiveIds,groups);
 const match=findMaterialReference(title,selectedMaterialNames(effectiveIds,groups),conflict);
 const canInclude=match?.basis==="confirmed-type";
 function resetReview(){setReviewed(false);setMaterialReviewed(false);setDraft("");}
 async function lookup(){
  if(!query||busy||!optIn)return;
  controller.current?.abort();const c=new AbortController();controller.current=c;
  setBusy(true);setOptIn(false);setError("");setResults(null);setSource(null);setChosen([]);resetReview();
  try{
   const response=await fetch("/api/admin/catalogue/material-search",{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8","x-gaur-material-consent":"search-stone-name"},body:query,signal:c.signal,cache:"no-store"});
   const data=await response.json();if(!response.ok)throw Error(typeof data.error==="string"?data.error:"Online search unavailable.");
   if(!c.signal.aborted)setResults(data.results);
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:"Online search unavailable.")}
  finally{if(controller.current===c){controller.current=null;setBusy(false)}}
 }
 function selectSource(result:MaterialSearchResult){setSource(result);setChosen([]);resetReview();}
 function choose(id:string,group:string,checked:boolean){
  setChosen(old=>checked?[...old.filter(other=>other!==id&&!(groupKind(group)==="material"&&materialGroups.some(g=>g.tags.some(t=>t.id===other)))),id]:old.filter(other=>other!==id));resetReview();
 }
 const sourceHref=source?.href;
 return <section aria-label="Stone name reference search" className="border-t border-input-border pt-3 space-y-3">
  <h4 className="text-sm font-medium">Research by stone name</h4>
  <p className="text-sm text-neutral-600">Search Wikipedia for the entered stone name. Trade names may not appear or may describe more than one material. Results are reading references, not identification or proof of quarry origin, durability, installation suitability or lifespan.</p>
  <label className="flex gap-2 items-start min-h-11 text-sm"><StyledCheckbox checked={optIn} disabled={!query||busy} onChange={event=>setOptIn(event.target.checked)}/>Only this stone name will be sent to Wikipedia. Do not include names of people, contact details or customer information.</label>
  <button type="button" className={button+" inline-flex items-center gap-2"} disabled={!query||!optIn||busy} onClick={()=>void lookup()}><Search size={16}/>{busy?"Searching…":"Search stone name"}</button>
  {!query&&<p className="text-xs text-neutral-600">Enter a valid stone name first.</p>}
  {busy&&<button type="button" className={button+" ml-2"} onClick={()=>{controller.current?.abort();controller.current=null;setBusy(false)}}>Cancel search</button>}
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  {results&&<div className="space-y-3 border border-input-border bg-white rounded-2xl p-3">
   <h5 className="text-sm font-medium">Possible references</h5>
   {!results.length&&<p role="status" className="text-sm text-neutral-600">No matching encyclopaedia pages found. This is common with supplier trade names. Confirm the known material in Classification to see Natural Stone Institute references.</p>}
   {results.map(result=><div key={result.id} className="rounded-xl border border-input-border p-3 space-y-2">
    <a href={result.href} target="_blank" rel="noopener noreferrer" className="font-medium text-sm underline inline-flex gap-1 items-center break-words">{result.title} <ExternalLink size={13}/></a>
    <p className="text-sm text-neutral-600 break-words">{result.snippet}… <span className="text-xs">Wikipedia search excerpt</span></p>
    <button type="button" className={button+(source?.id===result.id?" !bg-black !text-white":"")} aria-pressed={source?.id===result.id} onClick={()=>selectSource(result)}>Review this reference</button>
   </div>)}
   {source&&<div className="space-y-3 border-t border-input-border pt-3">
    <p className="text-sm">Review <a href={sourceHref} target="_blank" rel="noopener noreferrer" className="underline font-medium">{source.title}</a> and choose only the details you know apply to this stone.</p>
    {!!candidates.length&&<fieldset className="space-y-2"><legend className="font-medium text-sm">Possible existing tags</legend>
     {candidates.map(tag=><label key={tag.id} className="flex gap-2 items-center min-h-11 rounded-xl border border-input-border p-2 text-sm"><StyledCheckbox checked={chosen.includes(tag.id)} onChange={event=>choose(tag.id,tag.group,event.target.checked)}/>{tag.name} <span className="text-xs text-neutral-600">· {tag.group}</span></label>)}
    </fieldset>}
    {!candidates.length&&<p className="text-xs text-neutral-600">No matching existing tags were found in the search excerpt. You can classify the stone manually.</p>}
    {conflict&&<p role="alert" className="text-sm text-amber-800">The name and material tags disagree. Confirm the correct classification before applying.</p>}
    {canInclude&&<div className="rounded-xl bg-input-background p-3 space-y-2">
     <h5 className="font-medium text-sm">Material uses and care · {match.reference.name}</h5>
     <p className="text-sm">{match.reference.summary}</p>
     <a href={match.reference.href} target="_blank" rel="noopener noreferrer" className="underline text-sm inline-flex gap-1 items-center">Natural Stone Institute <ExternalLink size={13}/></a>
     <label className="flex items-start gap-2 text-sm"><StyledCheckbox checked={materialReviewed} onChange={event=>{setMaterialReviewed(event.target.checked);setReviewed(false);setDraft("")}}/>I reviewed this general material information and confirmed the material type. Include it in my draft, not as a performance guarantee.</label>
    </div>}
    <button type="button" className={button} disabled={conflict} onClick={()=>{const base=descriptionVariant(title,effectiveIds,groups,0);setDraft(materialReviewed?appendMaterialNote(base,match):base);setReviewed(false)}}>Prepare reviewed draft</button>
    <label className="block text-sm">Your verified description <span className="text-xs text-neutral-600">(optional)</span><textarea value={draft} maxLength={2000} placeholder={description||"Write or prepare a draft from confirmed details."} rows={4} className="block mt-1 w-full rounded-2xl border border-input-border bg-input-background p-3 text-base" onChange={event=>{setDraft(event.target.value);setReviewed(false)}}/></label>
    <label className="flex items-start gap-2 text-sm"><StyledCheckbox checked={reviewed} onChange={event=>setReviewed(event.target.checked)}/>I confirmed these selected tags and description for the actual stone, and reviewed any general material notes.</label>
    <button type="button" className={button+" !bg-black !text-white"} disabled={!reviewed||conflict||(!chosen.length&&!draft.trim())} onClick={()=>{onApply({tagIds:chosen,removeTagIds:removeIds,...(draft.trim()?{description:draft.trim()}: {})});setReviewed(false)}}>Apply my reviewed research</button>
    <p className="text-xs text-neutral-600">The trade name stays unchanged. Nothing is saved until you complete the normal editor and confirm required tags. Never estimate service life or installation safety from search results.</p>
   </div>}
  </div>}
 </section>
}
