"use client";
import {useEffect,useRef,useState,useCallback} from "react";
import {Fingerprint,LockKeyhole,ShieldCheck} from "lucide-react";
import {platformAuthenticatorIsAvailable,startRegistration,startAuthentication} from "@simplewebauthn/browser";
import type {PublicKeyCredentialCreationOptionsJSON,PublicKeyCredentialRequestOptionsJSON} from "@simplewebauthn/browser";
import {signOutHere} from "@/lib/admin/session-client";
import {safeAdminReturn} from "@/lib/admin/device-return";

type Status={enabled:boolean;dismissed:boolean;locked:boolean;devicePresent:boolean;canUsePin:boolean;hasPin:boolean;hasWebAuthn:boolean;attemptsRemaining:number;leaseMs:number};
const button="rounded-full px-5 py-3 bg-black text-white disabled:opacity-40";
const secondary="rounded-full px-5 py-3 border border-current disabled:opacity-40";
const input="w-full rounded-xl border border-current/20 px-4 py-3 bg-transparent text-center tracking-widest outline-offset-2";
const endpoint="/api/admin/device-unlock";
async function status():Promise<Status>{
 const r=await fetch(endpoint,{cache:"no-store"});
 if(!r.ok&&r.status!==423)throw new Error("Could not verify this login.");
 const body=await r.json();if(typeof body.enabled!=="boolean")throw new Error("Could not verify this device.");
 return body;
}
async function command(action:string,fields:Record<string,unknown>={},keepalive=false){
 const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...fields}),cache:"no-store",keepalive});
 const body=await r.json();
 if(!r.ok)throw new Error(body.error||"Device verification unavailable.");
 return body;
}
function notice(){window.dispatchEvent(new Event("gmg:device-settings"))}
function ErrorText({message}:{message:string}){return message?<p role="alert" className="text-sm text-red-600 dark:text-red-400">{message}</p>:null}
function Heading({title,children}:{title:string;children:React.ReactNode}){return <div className="space-y-3">
 <div className="w-14 h-14 rounded-2xl border border-current/20 grid place-items-center"><ShieldCheck size={28}/></div><h1 className="text-3xl font-medium">{title}</h1><p className="text-sm opacity-70 leading-relaxed">{children}</p>
 </div>}
export function DeviceSetup({onboarding=false}:{onboarding?:boolean}){
 const [state,setState]=useState<Status|null>(null),[available,setAvailable]=useState(false),[pin,setPin]=useState(""),[confirm,setConfirm]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const target=()=>safeAdminReturn(new URLSearchParams(window.location.search).get("returnTo"));
 const reload=useCallback(async()=>{try{const s=await status();setState(s);if(onboarding){if(s.locked){window.location.replace("/admin/unlock?returnTo="+encodeURIComponent(target()));return;}if(s.enabled||s.dismissed)window.location.replace(target());}}catch{setMessage("We couldn't verify your login. Reconnect and retry, or sign in again.")}},[onboarding]);
 useEffect(()=>{void reload();void platformAuthenticatorIsAvailable().then(setAvailable).catch(()=>setAvailable(false));},[reload]);
 async function perform(action:string){
  if(busy)return;
  if((action==="pin-enroll"||action==="register")&&(!/^\d{4}$/.test(pin)||pin!==confirm)){setMessage("Enter and confirm the same four-digit PIN.");return;}
  setBusy(true);setMessage("");
  try{
   if(action==="register"){
    const {options}=await command("register-options");
    const response=await startRegistration({optionsJSON:options as PublicKeyCredentialCreationOptionsJSON});
    await command("register-finish",{response,pin});
   }else await command(action,action==="pin-enroll"?{pin}:{});
   setPin("");setConfirm("");notice();
   if(onboarding){window.location.replace(target());return;}
   await reload();
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to update device security.");}
  finally{setBusy(false);}
 }
 return <section className="max-w-lg w-full space-y-5 p-6 rounded-3xl border border-current/15 bg-background text-foreground">
  <Heading title={onboarding?"Protect this device":"Device unlock"}>Optional protection for this verified login. Use your device’s built-in verification (fingerprint, face recognition, Windows Hello or device PIN, depending on your device), or choose a four-digit app PIN. Email sign-in and remote session revocation remain available.</Heading>
  <ErrorText message={message}/>
  {!state?<div className="flex flex-wrap gap-2"><button className={secondary} onClick={()=>void reload()}>Retry verification</button><button className={secondary} onClick={()=>void signOutHere()}>Sign in again</button></div>:state.enabled?<div className="space-y-3">
   <p role="status" className="flex gap-2 items-center"><ShieldCheck size={18}/> Enabled: {[state.hasWebAuthn&&"Device verification",state.hasPin&&"App PIN"].filter(Boolean).join(" + ")}</p>
   <div className="flex flex-wrap gap-3"><button disabled={busy} className={button} onClick={()=>void perform("lock")}>Lock now</button><button disabled={busy} className={secondary} onClick={()=>void perform("disable")}>Turn off</button></div>
   <p className="text-xs opacity-70">Refresh or a short tab switch can resume without another PIN. If you stay away for about two minutes, the device locks automatically. Lock now is immediate. To change protection method, turn it off after verifying, then set it up again.</p>
  </div>:<>
   <div className="space-y-3"><label className="block text-sm font-medium" htmlFor="device-pin">App PIN {available?"(fallback for device verification)":""}</label>
    <input id="device-pin" className={input} type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} pattern="[0-9]{4}" placeholder="Four digits" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,""))}/>
    <label className="block text-sm" htmlFor="confirm-device-pin">Confirm app PIN</label><input id="confirm-device-pin" className={input} type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} pattern="[0-9]{4}" placeholder="Confirm" value={confirm} onChange={e=>setConfirm(e.target.value.replace(/\D/g,""))}/>
   </div>
   <div className="flex flex-col gap-3">
    {available&&<button disabled={busy||pin.length!==4} className={button+" flex items-center justify-center gap-2"} onClick={()=>void perform("register")}><Fingerprint size={20}/> Use device verification</button>}
    <button disabled={busy||pin.length!==4} className={available?secondary:button} onClick={()=>void perform("pin-enroll")}>Use app PIN only</button>
    {onboarding&&<button disabled={busy} className="underline text-sm py-3" onClick={()=>void perform("skip")}>Skip for now</button>}
   </div>
   {!available&&<p className="text-xs opacity-70">Platform verification is not available in this browser. An app PIN is still optional.</p>}
  </>}
 </section>
}
export function DeviceUnlockPanel({state,onUnlocked}:{state:Status|null;onUnlocked:()=>void}){
 const [pin,setPin]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[current,setCurrent]=useState(state);
 useEffect(()=>{setCurrent(state)},[state]);
 async function unlock(method:"pin"|"device"){
  if(busy)return;setBusy(true);setMessage("");
  try{
   if(method==="pin")await command("pin-unlock",{pin});
   else{const {options}=await command("auth-options");if(options){const response=await startAuthentication({optionsJSON:options as PublicKeyCredentialRequestOptionsJSON});await command("auth-finish",{response});}}
   setPin("");onUnlocked();
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to unlock.");try{setCurrent(await status())}catch{/* remain locked */}}
  finally{setBusy(false);}
 }
 return <section className="max-w-lg w-full space-y-5 p-6 rounded-3xl border border-current/15 bg-background text-foreground">
  <Heading title="Admin locked">Verify this device to continue. Your login is still protected by your email account.</Heading>
  <ErrorText message={message}/>
  {current?.devicePresent&&current.hasWebAuthn&&<button disabled={busy} className={button+" flex items-center justify-center gap-2 w-full"} onClick={()=>void unlock("device")}><Fingerprint size={20}/> Unlock with device verification</button>}
  {current?.devicePresent&&current.hasPin&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();void unlock("pin")}}>
   <label htmlFor="unlock-pin" className="block text-sm">Four-digit app PIN {current.attemptsRemaining<5&&`· ${current.attemptsRemaining} attempts left`}</label>
   <input id="unlock-pin" className={input} type="password" inputMode="numeric" maxLength={4} autoComplete="off" disabled={!current.canUsePin||busy} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,""))}/>
   <button className={button+" w-full"} disabled={!current.canUsePin||busy||pin.length!==4}>Unlock</button>
  </form>}
  {!current?.devicePresent&&<p className="text-sm opacity-70">This browser cannot verify its saved device. Sign in again with your email to recover access.</p>}
  <button disabled={busy} className={secondary+" w-full"} onClick={()=>void signOutHere()}>Sign in again by email</button>
 </section>
}
export function UnlockPage(){
 const [state,setState]=useState<Status|null>(null);
 const complete=()=>window.location.replace(safeAdminReturn(new URLSearchParams(window.location.search).get("returnTo")));
 useEffect(()=>{void status().then(s=>{if(!s.locked)complete();else setState(s)}).catch(()=>setState(null));},[]);
 return <main className="min-h-screen grid place-items-center p-4 bg-background"><DeviceUnlockPanel state={state} onUnlocked={complete}/></main>;
}
export function DeviceUnlockGate({children}:{children:React.ReactNode}){
 const [state,setState]=useState<Status|null>(null),[blocked,setBlocked]=useState(true);
 const current=useRef<Status|null>(null),generation=useRef(0);
 const unavailable=useRef(true);
 const refresh=useCallback(async()=>{
  const seq=++generation.current;
  try{
   let next=await status();
   if(seq!==generation.current)return;
   // A visible resume or reload may extend an existing *valid* lease, never
   // an expired one. The server validates the session, version and expiration.
   if(next.enabled&&!next.locked&&!document.hidden){
    try {
     const renewed=await command("renew");
     next={...next,leaseMs:renewed.leaseMs};
    } catch {
     // Lock, expiry or revocation may have won the race. Check again rather
     // than exposing protected UI from a stale successful status response.
     next=await status();
     if(!next.locked)throw new Error("Could not renew device lease.");
    }
   }
   if(seq!==generation.current)return;
   current.current=next;setState(next);unavailable.current=false;
   setBlocked(next.locked||(next.enabled&&document.hidden));
  }catch{if(seq===generation.current){unavailable.current=true;setBlocked(true)}}
 },[]);
 useEffect(()=>{
  function hide(){
   // Keep the mounted draft private while backgrounded. Do NOT immediately
   // revoke the server lease on pagehide: refresh, navigation, system dialogs
   // and very brief tab switches would otherwise require another PIN.
   // Simply stop renewing. The server's two-minute lease expires on its own.
   generation.current++;
   if(current.current?.enabled!==false)setBlocked(true);
  }
  function visibility(){if(document.hidden)hide();else void refresh()}
  async function renew(){
   if(document.hidden)return;
   if(unavailable.current||!current.current?.enabled||current.current.locked){void refresh();return;}
   const seq=generation.current;
   try{await command("renew");}
   catch{if(seq===generation.current&&!document.hidden)void refresh()}
  }
  void refresh();
  const timer=window.setInterval(()=>void renew(),30000);
  document.addEventListener("visibilitychange",visibility);window.addEventListener("pagehide",hide);window.addEventListener("pageshow",visibility);window.addEventListener("gmg:device-settings",refresh);
  return()=>{generation.current++;clearInterval(timer);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",hide);window.removeEventListener("pageshow",visibility);window.removeEventListener("gmg:device-settings",refresh)};
 },[refresh]);
 return <><div className="contents" inert={blocked} aria-hidden={blocked} style={blocked?{visibility:"hidden"}:undefined}>{children}</div>{blocked&&<main className="fixed inset-0 z-[1000] grid place-items-center overflow-y-auto p-4 bg-background text-foreground">{state?.locked?<DeviceUnlockPanel state={state} onUnlocked={()=>void refresh()}/>:<div role="status" className="text-center space-y-4"><LockKeyhole className="mx-auto"/><p>Verifying device…</p><div className="flex flex-wrap justify-center gap-3"><button type="button" className={secondary} onClick={()=>void refresh()}>Retry</button><button type="button" className={secondary} onClick={()=>void signOutHere()}>Sign in again</button></div></div>}</main>}</>;
}
