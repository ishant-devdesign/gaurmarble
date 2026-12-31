"use client";
import { useEffect,useRef,useState } from "react";
import { clearLocalLogin,signOutHere } from "@/lib/admin/session-client";
const IDLE_MS=30*60_000;
export default function SessionGate({children}:{children:React.ReactNode}){
 const [verification,setVerification]=useState<"ok"|"unavailable"|"ended">("ok");
 const lastActivity=useRef(Date.now());
 const ended=useRef(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{
  const activity=()=>lastActivity.current=Date.now();
  const events=["pointerdown","keydown","touchstart"];
  events.forEach(event=>window.addEventListener(event,activity,{passive:true}));
  async function check(){
   if(ended.current||request.current||document.visibilityState!=="visible")return;
   if(Date.now()-lastActivity.current>=IDLE_MS){
    ended.current=true;setVerification("ended");void signOutHere();return;
   }
   const controller=new AbortController();request.current=controller;
   let timedOut=false;const deadline=setTimeout(()=>{timedOut=true;controller.abort();},10000);
   try{
    const res=await fetch("/api/admin/sessions/current",{cache:"no-store",signal:controller.signal});
    if(res.status===401||res.status===403){
     ended.current=true;setVerification("ended");
     await clearLocalLogin();window.location.replace("/admin");
    }else if(!res.ok)setVerification("unavailable");
    else setVerification("ok");
   }catch{if(timedOut||!controller.signal.aborted)setVerification("unavailable");}
   finally{clearTimeout(deadline);if(request.current===controller)request.current=null;}
  }
  const timer=window.setInterval(()=>void check(),30_000);
  const visible=()=>{if(document.visibilityState==="visible")void check();};
  window.addEventListener("focus",visible);window.addEventListener("online",visible);document.addEventListener("visibilitychange",visible);
  void check();
  return()=>{clearInterval(timer);request.current?.abort();request.current=null;events.forEach(event=>window.removeEventListener(event,activity));window.removeEventListener("focus",visible);window.removeEventListener("online",visible);document.removeEventListener("visibilitychange",visible);};
 },[]);
 if(verification==="ended")return <div className="min-h-screen flex flex-col gap-4 items-center justify-center p-6 text-center bg-background" role="status"><h1 className="text-4xl font-light">Session ended</h1><p>Returning to sign in.</p><button className="rounded-full bg-black text-white px-5 py-3" onClick={()=>void signOutHere()}>Sign out here</button></div>;
 // On a transient outage hide and inert the work, but do not unmount a draft
 // with unsaved changes. Once verification recovers it is safe to resume.
 return <>
   <div className={verification==="unavailable"?"invisible":"contents"} inert={verification==="unavailable"} aria-hidden={verification==="unavailable"||undefined}>{children}</div>
   {verification==="unavailable"&&<div className="fixed inset-0 z-[999] flex flex-col gap-4 items-center justify-center p-6 text-center bg-background" role="status"><h1 className="text-4xl font-light">Verifying login</h1><p>The connection could not verify your login. Reconnecting securely…</p><button className="rounded-full bg-black text-white px-5 py-3" onClick={()=>void signOutHere()}>Sign out here</button></div>}
 </>;
}
