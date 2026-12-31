"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, X, Check, ScanEye } from "lucide-react";
import MaterialReferenceCard from "./MaterialReferenceCard";
import { appendMaterialNote, findMaterialReference, removeMaterialNote } from "@/lib/catalogue/material-reference";
import { buildGuidedDraft, materialConflict, selectedMaterialNames, type GuideAnswer, type GuideQuestion, type GuidedDraft, type PhotoDescriptor, type TagGroup } from "@/lib/catalogue/photo-assist";

type Props={
  questions:GuideQuestion[]; title:string; selectedTagIds:string[]; groups:TagGroup[]; visual?:PhotoDescriptor; previousApplications?:string[];
  onApply:(draft:GuidedDraft)=>void; onSkip:()=>void;
};
const action="rounded-full min-h-12 bg-black text-white px-4 py-2.5 text-base font-medium disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-accent";
const neutral="rounded-full min-h-12 border border-input-border bg-white px-4 py-2.5 text-base font-medium hover:bg-input-background focus-visible:ring-2 focus-visible:ring-accent";

export default function PhotoGuideDialog({questions,title,selectedTagIds,groups,visual,previousApplications,onApply,onSkip}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const stepHeading=useRef<HTMLHeadingElement>(null);
  const reduced=useReducedMotion();
  const [index,setIndex]=useState(0);
  const [answers,setAnswers]=useState<Record<string,GuideAnswer>>({});
  const [note,setNote]=useState("");
  const [draft,setDraft]=useState<GuidedDraft|null>(null);
  const [direction,setDirection]=useState(1);
  const [variant,setVariant]=useState(0);
  const [approvedReferenceKey,setApprovedReferenceKey]=useState<string|null>(null);
  const review=index===questions.length;
  const question=questions[index];
  const effectiveIds=(value:GuidedDraft)=>[...new Set([...selectedTagIds,...value.tagIds])].filter(id=>!value.removeTagIds?.includes(id));
  const conflicted=!!draft&&materialConflict(draft.title,effectiveIds(draft),groups);
  const matchFor=(value:GuidedDraft)=>findMaterialReference(value.title,selectedMaterialNames(effectiveIds(value),groups),materialConflict(value.title,effectiveIds(value),groups));
  const reference=draft?matchFor(draft):null;
  const included=!!reference&&!!draft?.description.includes(reference.reference.publicNote);
  const withApprovedNote=(value:GuidedDraft)=>{
    const match=matchFor(value);
    return match?.basis==="confirmed-type"&&match.reference.key===approvedReferenceKey?{...value,description:appendMaterialNote(value.description,match),reviewedReferenceKey:match.reference.key}:value;
  };
  const answer=question?answers[question.id]:undefined;
  const setAnswer=(newAnswer:GuideAnswer)=>{if(question)setAnswers(old=>({...old,[question.id]:newAnswer}));};
  const chosen=(id:string)=>answer?.mode==="tag"?answer.id===id:answer?.mode==="tags"?answer.ids.includes(id):false;
  const choose=(id:string)=>{
    if(question?.kind!=="application"){setAnswer({mode:"tag",id});return;}
    const ids=answer?.mode==="tags"?answer.ids:answer?.mode==="tag"?[answer.id]:[];
    const next=ids.includes(id)?ids.filter(value=>value!==id):[...ids,id];
    setAnswer(next.length?{mode:"tags",ids:next}:{mode:"skip"});
  };
  const generate=(n:number)=>withApprovedNote(buildGuidedDraft({title,selectedTagIds,groups,visual,questions,answers,note,variant:n,previousApplications}));

  useEffect(()=>{
    const element=dialog.current;
    if(element&&!element.open)element.showModal();
    return()=>{if(element?.open)element.close();};
  },[]);
  useEffect(()=>{stepHeading.current?.focus();},[index]);

  function next(){
    setDirection(1);
    if(index===questions.length-1){setDraft(generate(variant));setIndex(questions.length);}
    else setIndex(i=>i+1);
  }
  function back(){setDirection(-1);setIndex(i=>Math.max(0,i-1));}
  const variants={
    enter:(dir:number)=>reduced?{opacity:1}:{opacity:0,x:dir*12,filter:"blur(4px)"},
    center:{opacity:1,x:0,filter:"blur(0px)"},
    exit:(dir:number)=>reduced?{opacity:1}:{opacity:0,x:-dir*12,filter:"blur(4px)"},
  };

  return <dialog ref={dialog} aria-labelledby="photo-guide-title" onCancel={event=>{event.preventDefault();onSkip();}} className="m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] sm:w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-3xl border border-input-border bg-white p-0 text-black shadow-2xl backdrop:bg-black/40">
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="photo-guide-title" className="font-medium text-xl flex items-center gap-2"><ScanEye size={21}/> Quick stone details</h2>
          <p className="text-xs text-neutral-600 mt-1">Only confirm details you know. You can skip anything and keep editing manually.</p>
        </div>
        <button type="button" onClick={onSkip} className="rounded-full min-h-11 min-w-11 p-2 hover:bg-input-background focus-visible:ring-2 focus-visible:ring-accent" aria-label="Close quick stone details"><X size={20}/></button>
      </div>
      <div className="flex gap-1" aria-label={review?"Review":`Question ${index+1} of ${questions.length}`}>{Array.from({length:questions.length+1},(_,i)=><span key={i} className={`h-1 flex-1 rounded-full ${i<=index?"bg-accent":"bg-input-background"}`}/>)}</div>
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        {!review&&question?<motion.div key={question.id} custom={direction} variants={variants} initial="enter" animate="center" exit="exit" transition={{duration:reduced?0:.18}} className="space-y-3">
          <p className="text-xs text-neutral-500">Question {index+1} of {questions.length}</p>
          <h3 ref={stepHeading} tabIndex={-1} className="text-xl font-medium focus:outline-none">{question.label}</h3>
          <p className="text-sm text-neutral-600">{question.detail}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={question.label}>
            {question.choices.map(choice=><button key={choice.id} type="button" aria-pressed={chosen(choice.id)} onClick={()=>choose(choice.id)} className={chosen(choice.id)?action:neutral}>{choice.label}</button>)}
            <button type="button" aria-pressed={answer?.mode==="other"} className={answer?.mode==="other"?action:neutral} onClick={()=>setAnswer({mode:"other",text:answer?.mode==="other"?answer.text:""})}>{question.kind==="name"?"Enter known name":"Other"}</button>
            <button type="button" aria-pressed={answer?.mode==="skip"} className={answer?.mode==="skip"?action:neutral} onClick={()=>setAnswer({mode:"skip"})}>Not sure / skip</button>
          </div>
          {answer?.mode==="other"&&<label className="block text-base">Your confirmed answer<input autoFocus type="text" value={answer.text} maxLength={question.kind==="name"?120:180} onChange={event=>setAnswer({mode:"other",text:event.target.value})} placeholder={question.placeholder} className="mt-1 block w-full min-h-12 rounded-2xl border border-input-border p-3 bg-input-background text-base focus-visible:ring-2 focus-visible:ring-accent"/></label>}
          {index===questions.length-1&&<label className="block text-base">Optional notes for the public description<textarea value={note} maxLength={400} onChange={event=>setNote(event.target.value)} className="mt-1 block w-full min-h-12 rounded-2xl border border-input-border p-3 bg-input-background text-base" rows={2} placeholder="Only confirmed details, e.g. intended use, that you want published"/></label>}
          <div className="flex justify-between items-center gap-2">
            <button type="button" onClick={index?back:onSkip} className={neutral+" flex items-center gap-1"}><ChevronLeft size={15}/>{index?"Back":"Skip all"}</button>
            <button type="button" onClick={next} className={action+" flex items-center gap-1"}>{index===questions.length-1?"Review draft":answer&&answer.mode!=="skip"?"Continue":"Skip question"}<ChevronRight size={15}/></button>
          </div>
        </motion.div>:draft&&<motion.div key="review" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" transition={{duration:reduced?0:.18}} className="space-y-3">
          <h3 ref={stepHeading} tabIndex={-1} className="text-xl font-medium focus:outline-none">Review the draft</h3>
          <p className="text-sm text-neutral-600">The draft uses supported visual details and your confirmed answers. It does not infer an application from a photo. Other/free-text answers remain description details, never new database tags.</p>
          <label className="block text-base">Title<input aria-label="Draft title" value={draft.title} maxLength={120} onChange={event=>setDraft(old=>old?{...old,title:event.target.value}:old)} className="mt-1 block w-full min-h-12 rounded-2xl border border-input-border p-3 bg-input-background text-base"/></label>
          <label className="block text-base">Description<textarea aria-label="Draft description" value={draft.description} onChange={event=>setDraft(old=>old?{...old,description:event.target.value}:old)} className="mt-1 block w-full min-h-12 rounded-2xl border border-input-border p-3 bg-input-background text-base" rows={4}/></label>
          {reference&&<MaterialReferenceCard key={reference.reference.key+reference.basis} match={reference} included={included} onToggle={()=>{
            setApprovedReferenceKey(included?null:reference.reference.key);
            setDraft(old=>old?{...old,description:included?removeMaterialNote(old.description,reference):appendMaterialNote(old.description,reference),reviewedReferenceKey:included?undefined:reference.reference.key}:old);
          }}/>}
          {conflicted&&<p role="alert" className="text-sm text-amber-800">The title and stone type disagree. Go back to confirm the correct type, or return to manual editing to correct the classification.</p>}
          {!!draft.removeTagIds?.length&&<p className="text-xs text-neutral-600">The previous stone-type tag will be replaced when you apply these answers.</p>}
          {draft.tagIds.length>0&&<div><p className="text-xs text-neutral-600 mb-1">Existing tags selected from your confirmed answers</p><div className="flex flex-wrap gap-1">{groups.flatMap(group=>group.tags).filter(tag=>draft.tagIds.includes(tag.id)).map(tag=><span key={tag.id} className="rounded-full bg-input-background px-3 py-1 text-sm">{tag.name}</span>)}</div></div>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={neutral} onClick={back}>Back</button>
            <button type="button" className={neutral} onClick={()=>{const nextVariant=variant+1;setVariant(nextVariant);setDraft(old=>old?withApprovedNote(buildGuidedDraft({title:old.title,selectedTagIds,groups,visual,questions,answers,note,variant:nextVariant,previousApplications:old.title===title?previousApplications:[]})):generate(nextVariant));}}>Regenerate draft</button>
            <button type="button" className={action+" flex items-center justify-center gap-2 w-full sm:w-fit"} disabled={conflicted||!draft.title.trim()||!draft.description.trim()} onClick={()=>onApply({...draft,title:draft.title.trim(),description:draft.description.trim(),reviewedReferenceKey:included?reference?.reference.key:undefined})}><Check size={16}/> Apply reviewed answers</button>
          </div>
          <p className="text-xs text-neutral-600">You must still review required classifications in the normal publishing step.</p>
          <button type="button" className="min-h-11 px-2 text-base underline" onClick={onSkip}>Keep manual editing</button>
        </motion.div>}
      </AnimatePresence>
    </div>
  </dialog>;
}
