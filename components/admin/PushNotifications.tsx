"use client";
import {useEffect,useState} from "react";
import {Bell,BellOff} from "lucide-react";
function bytes(value:string) {
 const base64=value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"=");
 return Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
}
async function command(action:string,subscription?:PushSubscription,detailedPreview?:boolean) {
 const res=await fetch("/api/admin/push",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,subscription:subscription?.toJSON(),detailedPreview}),cache:"no-store"});
 if(!res.ok)throw new Error("Unable to update notifications. Try again.");
 return res.json();
}
export default function PushNotifications(){
 const [supported,setSupported]=useState<boolean|null>(null),[checking,setChecking]=useState(true);
 const [enabled,setEnabled]=useState(false),[detailedPreview,setDetailedPreview]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{
  const support="serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
  setSupported(support);
  if(!support){setChecking(false);return;}
  let alive=true;
  void fetch("/api/admin/push",{cache:"no-store"}).then(async r=>{
   if(!r.ok)throw new Error();const data=await r.json();
   const registration=await navigator.serviceWorker.getRegistration("/admin/");
   const sub=await registration?.pushManager.getSubscription();
   if(alive){
    const registered=!!data.enabled&&!!sub&&Notification.permission==="granted";
    setEnabled(registered);setDetailedPreview(registered&&data.detailedPreview===true);
   }
  }).catch(()=>{if(alive)setMessage("Could not check notification settings. Try again.");}).finally(()=>{if(alive)setChecking(false);});
  return()=>{alive=false;};
 },[]);
 async function toggle(){
  if(busy)return;setBusy(true);setMessage("");
  try{
   if(enabled){
    await command("disable");
    const reg=await navigator.serviceWorker.getRegistration("/admin/");
    const sub=await reg?.pushManager.getSubscription();await sub?.unsubscribe();
    setEnabled(false);setDetailedPreview(false);setMessage("Alerts turned off on this device.");
   }else{
    // Must occur directly from a user gesture, particularly on iOS.
    const permission=await Notification.requestPermission();
    if(permission!=="granted"){setMessage("Allow notifications in your browser or phone settings, then try again.");return;}
    const reg=await navigator.serviceWorker.register("/admin/sw.js");
    const ready=reg.active?reg:await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error("App setup is taking longer. Try again.")),10000))]);
    const key=(await command("prepare")).publicKey;
    const existing=await ready.pushManager.getSubscription();if(existing)await existing.unsubscribe();
    const subscription=await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(key)});
    try {await command("enable",subscription,detailedPreview);}
    catch(e){await subscription.unsubscribe().catch(()=>{});throw e;}
    setEnabled(true);setMessage("Alerts are enabled on this device.");
   }
  }catch(err){setMessage(err instanceof Error?err.message:"Unable to update notifications.");}
  finally{setBusy(false);}
 }
 async function changePreview(next:boolean){
  if(busy)return;
  if(!enabled){setDetailedPreview(next);return;}
  setBusy(true);setMessage("");
  try{
   const result=await command("set-preview",undefined,next);
   setDetailedPreview(result.detailedPreview===true);
   setMessage(next?"Detailed previews enabled on this device.":"Future alerts will hide customer details.");
  }catch(err){setMessage(err instanceof Error?err.message:"Unable to update preview settings.");}
  finally{setBusy(false);}
 }
 return <section className="max-w-xl rounded-3xl border border-input-border bg-white p-5 space-y-4" aria-label="Inquiry notifications">
  <div className="flex items-center gap-3"><div className="rounded-full bg-input-background p-3">{enabled?<Bell size={22}/>:<BellOff size={22}/>}</div><div><h2 className="text-2xl font-medium">Inquiry notifications</h2><p className="text-sm text-neutral-600">Free alerts from GMG Admin</p></div></div>
  <p className="text-sm">Get a phone or desktop notification when a customer submits an inquiry, even when the app is closed. Tap it to see their details after signing in or unlocking. No WhatsApp or SMS charges.</p>
  {supported===false?<p className="text-sm rounded-2xl bg-input-background p-3">On iPhone or iPad, add GMG Admin to your Home Screen and open it there (iOS 16.4+). On other devices use a browser supporting web push.</p>:<button type="button" disabled={busy||checking||supported===null} onClick={()=>void toggle()} className="rounded-full bg-black text-white px-5 py-3 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2">{busy||checking?"Please wait…":enabled?"Turn off alerts":"Enable alerts on this device"}</button>}
  {supported===true&&<fieldset disabled={busy||checking} className="rounded-2xl border border-input-border p-4 space-y-3">
   <legend className="px-1 text-sm font-medium">Notification preview</legend>
   <label className="flex items-start gap-3 min-h-11 cursor-pointer">
    <input type="radio" name="push-preview" className="mt-1 h-5 w-5 shrink-0 accent-black" checked={!detailedPreview} onChange={()=>void changePreview(false)}/>
    <span><span className="block font-medium">Private (recommended)</span><span className="block text-sm text-neutral-600">Show only that a new inquiry arrived. Open the admin inbox to see who sent it.</span></span>
   </label>
   <label className="flex items-start gap-3 min-h-11 cursor-pointer">
    <input type="radio" name="push-preview" className="mt-1 h-5 w-5 shrink-0 accent-black" checked={detailedPreview} onChange={()=>void changePreview(true)}/>
    <span><span className="block font-medium">Detailed preview</span><span className="block text-sm text-neutral-600">Show the sender, contact details, selected stones and project notes, like the WhatsApp inquiry summary.</span></span>
   </label>
   <p className="text-xs text-neutral-600">Detailed previews can expose customer information to anyone who can see this device’s lock screen or notification history. Only enable on a trusted private device. Previously delivered alerts cannot be recalled.</p>
  </fieldset>}
  {message&&<p role="status" className="text-sm bg-input-background rounded-2xl p-3">{message}</p>}
  <p className="text-xs text-neutral-600">Private previews keep customer details inside the admin inbox. Alerts stop when this login session ends. Email delivery remains independent.</p>
 </section>;
}
