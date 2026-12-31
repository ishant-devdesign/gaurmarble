"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import Sidebar from "@/components/admin/Sidebar";
import SessionGate from "@/components/admin/SessionGate";
import AdminRouteSkeleton,{adminRoute} from "@/components/admin/AdminRouteSkeleton";

function ContentTransition({ children, direction, leaving }: { children: React.ReactNode; direction: number; leaving: boolean }) {
  const reduced = useReducedMotion();
  return <motion.div
    inert={leaving && !reduced} aria-hidden={leaving && !reduced || undefined}
    initial={reduced ? false : {opacity:0, y:direction*12, scale:.992, filter:"blur(5px)"}}
    animate={leaving&&!reduced
      ? {opacity:[1,.55,.08],y:[0,direction*-3,direction*-8],scale:[1,.999,.998],filter:["blur(0px)","blur(1px)","blur(3px)"]}
      : reduced ? {opacity:1,y:0,scale:1,filter:"none"} : {opacity:[0,.72,1],y:[direction*12,direction*2,0],scale:[.992,.998,1],filter:["blur(5px)","blur(1px)","blur(0px)"],transitionEnd:{filter:"none"}}}
    transition={reduced ? {duration:0} : {duration:leaving?.14:.32,times:[0,.6,1],ease:[.22,1,.36,1]}}
    className="flex flex-col min-h-0 flex-1 h-full"
  >{children}</motion.div>;
}
const adminRoutes = ["/admin/inventory","/admin/tags","/admin/guides","/admin/messages","/admin/settings"];


export default function ShellClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const currentIndex = adminRoutes.indexOf(pathname);
  const navigation = useRef({ pathname, index: currentIndex, direction: 0 });
  if (navigation.current.pathname !== pathname) {
    navigation.current = { pathname, index: currentIndex, direction: Math.sign(currentIndex - navigation.current.index) };
  }
  const reduced = useReducedMotion();
  const [pending,setPending]=useState<{target:string;direction:number;phase:"exit"|"loading"}|null>(null);
  const exitTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const failureTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const leaving=pending?.phase==="exit" && pending.target!==pathname;
  const showingSkeleton=pending?.phase==="loading" && pending.target!==pathname;
  const displayPath=showingSkeleton?pending.target:pathname;
  const direction=pending?.direction??navigation.current.direction;
  function clearTimers(){
    if(exitTimer.current){clearTimeout(exitTimer.current);exitTimer.current=null;}
    if(failureTimer.current){clearTimeout(failureTimer.current);failureTimer.current=null;}
  }
  function navigate(href:string){
    if(pathname === "/admin/guides" && href!==pathname && !window.dispatchEvent(new Event("gmg:before-guide-navigation",{cancelable:true})))return;
    clearTimers();
    if(href===pathname){setPending(null);return;}
    const from=pending?.target??pathname;
    const delta=Math.sign(adminRoutes.indexOf(href)-adminRoutes.indexOf(from));
    const startLoading=()=>{
      setPending({target:href,direction:delta,phase:"loading"});
      router.push(href);
      // If a navigation fails to resolve, restore the live current route.
      failureTimer.current=setTimeout(()=>setPending(previous=>previous?.target===href?null:previous),15000);
    };
    if(reduced||pending?.phase==="loading"){startLoading();return;}
    setPending({target:href,direction:delta,phase:"exit"});
    exitTimer.current=setTimeout(startLoading,140);
  }
  useEffect(()=>{
    if(pending?.target===pathname){clearTimers();setPending(null);}
    // Preserve destination direction and skeleton while an older rapid navigation resolves.
  },[pathname,pending?.target]);
  useEffect(()=>()=>clearTimers(),[]);
  // Register admin service worker at /admin/sw.js so scope is /admin/
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const registerSW = async () => {
        try {
          const reg = await navigator.serviceWorker.register("/admin/sw.js");
          console.log("[SW] registered:", reg.scope);
        } catch (err) {
          console.warn("[SW] registration failed", err);
        }
      };
      registerSW();
    }
  }, []);

  // Listen for beforeinstallprompt and store event on window for other UI to use.
  // Also dispatch a custom event so UI components can listen instead of reading window directly.
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      const ev = e as any;
      ev.preventDefault();
      // store globally for UI to trigger later
      (window as any).__GMG_deferredPrompt = ev;
      // notify app UI that an install prompt is available
      window.dispatchEvent(new CustomEvent("gmg:beforeinstall"));
      console.log("[PWA] beforeinstallprompt captured");
    };

    window.addEventListener(
      "beforeinstallprompt",
      onBeforeInstall as EventListener,
    );
    return () =>
      window.removeEventListener(
        "beforeinstallprompt",
        onBeforeInstall as EventListener,
      );
  }, []);

  // Expose a function on window to trigger the saved prompt (safe to call from UI)
  useEffect(() => {
    (window as any).__GMG_promptInstall = async () => {
      const deferred = (window as any).__GMG_deferredPrompt;
      if (!deferred) {
        console.warn("[PWA] no deferred prompt available");
        return null;
      }
      try {
        await deferred.prompt();
        const choice = await deferred.userChoice;
        // clear stored prompt so it can't be reused
        (window as any).__GMG_deferredPrompt = null;
        console.log("[PWA] userChoice", choice);
        return choice;
      } catch (err) {
        console.warn("[PWA] prompt failed", err);
        return null;
      }
    };

    // cleanup helper on unmount
    return () => {
      try {
        delete (window as any).__GMG_promptInstall;
      } catch {}
    };
  }, []);

  return (
    <SessionGate><div className="flex flex-col lg:flex-row h-screen w-full overflow-hidden bg-background text-foreground p-3 gap-3">
      <Sidebar onNavigate={navigate} />
      <main className="flex-1 bg-card-background rounded-4xl flex flex-col p-3 h-[calc(100vh-200px)] lg:h-full">
        <ContentTransition key={displayPath} direction={direction} leaving={leaving}>{showingSkeleton?<AdminRouteSkeleton route={adminRoute(displayPath)}/>:children}</ContentTransition>
      </main>
    </div></SessionGate>
  );
}
