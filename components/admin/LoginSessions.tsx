"use client";
import { useEffect,useState,useRef } from "react";
import { Laptop, Smartphone, Tablet, ShieldCheck, RefreshCw, LogOut } from "lucide-react";
import {SessionRowsSkeleton} from "@/components/admin/AdminRouteSkeleton";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { clearLocalLogin } from "@/lib/admin/session-client";
type Row={sessionId:string;email:string;device:string|null;browser:string|null;os:string|null;ip:string|null;city:string|null;region:string|null;country:string|null;loginAt:string;firstSeenAt:string;lastActiveAt:string;endedAt:string|null;endReason:string|null;current:boolean;canEnd:boolean};
type Response={role:"admin"|"owner";sessions:Row[]};
const pill="rounded-full border border-badge-border px-4 py-2 text-sm font-medium hover:bg-input-background transition-colors motion-reduce:transition-none disabled:opacity-50";
const date=(value:string)=>new Date(value).toLocaleString();
export default function LoginSessions(){
 const [data,setData]=useState<Response|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [target,setTarget]=useState<Row|null>(null),[busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const controller=useRef<AbortController|null>(null);
 async function refresh(){
  controller.current?.abort();const abort=new AbortController();controller.current=abort;
  setLoading(true);setError("");
  try{
   const res=await fetch("/api/admin/sessions",{cache:"no-store",signal:abort.signal});
   if(!res.ok)throw new Error("Could not load login sessions");
   const result=await res.json();if(!abort.signal.aborted)setData(result);
  }catch(err){if(!abort.signal.aborted)setError(err instanceof Error?err.message:"Could not load login sessions");}
  finally{if(!abort.signal.aborted)setLoading(false);}
 }
 useEffect(()=>{void refresh();return()=>controller.current?.abort();},[]);
 async function end(){
  if(!target||busy)return;setBusy(true);setNotice("");
  try{
   const res=await fetch("/api/admin/sessions/end",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:target.current?"current":target.sessionId})});
   const result=await res.json().catch(()=>null);
   if(!res.ok)throw new Error(result?.error||"Could not end session");
   setTarget(null);
   if(target.current){await clearLocalLogin();window.location.replace("/admin");return;}
   setNotice("App access ended for that session. Its open screen will sign out at the next check.");
   await refresh();
  }catch(err){setNotice(err instanceof Error?err.message:"Could not end session.");}
  finally{setBusy(false);}
 }
 const rows=data?.sessions??[];
 return <section className="flex flex-col gap-4 w-full max-w-5xl pb-8">
   <div className="flex flex-wrap justify-between items-start gap-3"><div><h2 className="text-3xl font-light">Login sessions</h2><p className="text-sm opacity-70">Review devices that accessed the admin area and end sessions you no longer use.</p></div><button type="button" onClick={()=>void refresh()} className={pill} disabled={loading||busy}><RefreshCw size={16} className="inline mr-2"/>Refresh</button></div>
   {data&&<div className="rounded-2xl bg-input-background border border-badge-border p-3 flex gap-2 items-start text-sm"><ShieldCheck size={20} className="shrink-0"/><div><p className="font-medium">{data.role==="owner"?"Owner access":"Admin access"}</p><p>{data.role==="owner"?"You can view all administrator sessions and end non-owner sessions or your own devices. Other owners manage their own devices.":"You can view and end your own devices only."}</p></div></div>}
   <p className="text-xs opacity-70">Location is approximate from the network; VPNs can change it. Login time comes from the Auth session. IP/device data reflects the first observed request. Last active includes session checks. Ended device history is visible for 24 hours; ended devices remain blocked from access.</p>
   {notice&&<p role="status" className="rounded-2xl border border-badge-border p-3 text-sm">{notice}</p>}
   {error&&<div role="alert" className="p-4 rounded-2xl border border-badge-border">{error} <button className={pill} onClick={()=>void refresh()}>Retry</button></div>}
   {loading&&!data&&<SessionRowsSkeleton/>}
   {!loading&&!error&&!rows.length&&<p>No sessions available.</p>}
   <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
    {rows.map(row=>{
     const Icon=row.device==="Phone"?Smartphone:row.device==="Tablet"?Tablet:Laptop;
     const place=[row.city,row.region,row.country].filter(Boolean).join(", ")||"Location unavailable";
     return <article key={row.sessionId} className="rounded-3xl border border-badge-border bg-white p-4 min-w-0 flex flex-col gap-3">
       <div className="flex items-start justify-between gap-2"><div className="flex gap-3 min-w-0"><div className="bg-input-background rounded-2xl p-3 shrink-0"><Icon size={24}/></div><div className="min-w-0"><p className="text-xl font-medium">{row.browser||"Unknown browser"} · {row.os||"Unknown OS"}</p><p className="text-sm opacity-70 break-all">{data?.role==="owner"?row.email:row.device||"Unknown device"}</p></div></div><span className={`rounded-full px-3 py-1 text-xs whitespace-nowrap ${row.current?"bg-black text-white":"bg-input-background"}`}>{row.current?"This device":row.endedAt?"Ended":"Active"}</span></div>
       <dl className="grid grid-cols-[100px_1fr] gap-2 text-sm"><dt className="opacity-70">IP address</dt><dd className="break-all">{row.ip||"Unavailable"}</dd><dt className="opacity-70">Approx. place</dt><dd>{place}</dd><dt className="opacity-70">Login</dt><dd>{date(row.loginAt)}</dd><dt className="opacity-70">Last active</dt><dd>{date(row.lastActiveAt)}</dd>{row.endedAt&&<><dt className="opacity-70">Ended</dt><dd>{date(row.endedAt)} ({row.endReason?.replaceAll("_"," ")||"ended"})</dd></>}</dl>
       {row.canEnd&&<button type="button" disabled={busy} onClick={()=>setTarget(row)} className={`${pill} self-end text-rose-600 border-rose-200`}><LogOut size={15} className="inline mr-2"/>{row.current?"Sign out here":"End session"}</button>}
     </article>;
    })}
   </div>
   <ConfirmDialog open={!!target} title={target?.current?"Sign out here?":"End this device’s session?"} description={target?.current?"This device will return to the login page. Other devices are unaffected.":"This immediately blocks the selected login from the admin application. It does not invalidate an already-issued Auth token everywhere outside this application."} confirmText={target?.current?"Sign out":"End session"} cancelText="Cancel" confirmVariant="danger" loading={busy} onConfirm={()=>void end()} onCancel={()=>{if(!busy)setTarget(null);}}/>
 </section>;
}
