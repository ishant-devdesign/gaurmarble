"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import Sidebar from "@/components/admin/Sidebar";
import { createSupabaseClient } from "@/lib/supabase/client";

function ContentTransition({ children, direction, leaving }: { children: React.ReactNode; direction: number; leaving: boolean }) {
  const reduced = useReducedMotion();
  return <motion.div
    inert={leaving && !reduced} aria-hidden={leaving && !reduced || undefined}
    initial={reduced ? false : {opacity:0, y:direction*6, filter:"blur(4px)"}}
    animate={leaving&&!reduced
      ? {opacity:0,y:direction*-5,filter:"blur(3px)"}
      : {opacity:1,y:0,filter:"blur(0px)",transitionEnd:{filter:"none"}}}
    transition={{ duration: reduced ? 0 : leaving ? .10 : .20, ease: "easeOut" }}
    className="flex flex-col min-h-0 flex-1 h-full"
  >{children}</motion.div>;
}
const adminRoutes = ["/admin/inventory","/admin/tags","/admin/messages","/admin/settings"];
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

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
  const [outgoing, setOutgoing] = useState<{source:string;direction:number}|null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout>|null>(null);
  const leaving = outgoing?.source === pathname;
  const direction = leaving ? outgoing.direction : navigation.current.direction;
  function navigate(href:string) {
    if(exitTimer.current){clearTimeout(exitTimer.current);exitTimer.current=null;}
    if(href===pathname){setOutgoing(null);return;}
    const delta=Math.sign(adminRoutes.indexOf(href)-currentIndex);
    if(reduced){setOutgoing(null);router.push(href);return;}
    setOutgoing({source:pathname,direction:delta});
    exitTimer.current=setTimeout(()=>{router.push(href);exitTimer.current=setTimeout(()=>{exitTimer.current=null;setOutgoing(null);},1500);},100);
  }
  useEffect(()=>{
    setOutgoing(null);
    return()=>{if(exitTimer.current){clearTimeout(exitTimer.current);exitTimer.current=null;}};
  },[pathname]);
  const supabase = createSupabaseClient();

  const lastActivityRef = useRef<number>(Date.now());
  const intervalRef = useRef<number | null>(null);

  function markActivity() {
    lastActivityRef.current = Date.now();
  }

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

  // Idle signout + activity tracking
  useEffect(() => {
    const events = ["mousedown", "keydown", "touchstart", "click"];

    events.forEach((event) => window.addEventListener(event, markActivity));

    intervalRef.current = window.setInterval(async () => {
      const idleTime = Date.now() - lastActivityRef.current;

      if (idleTime >= IDLE_TIMEOUT_MS) {
        try {
          await supabase.auth.signOut();
        } catch (err) {
          console.error("signOut failed", err);
        }
        router.replace("/admin");
      }
    }, 1000); // check every second

    return () => {
      events.forEach((event) =>
        window.removeEventListener(event, markActivity),
      );

      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [router, supabase]);

  return (
    <div className="flex flex-col lg:flex-row h-screen w-full overflow-hidden bg-background text-foreground p-3 gap-3">
      <Sidebar onNavigate={navigate} />
      <main className="flex-1 bg-card-background rounded-4xl flex flex-col p-3 h-[calc(100vh-200px)] lg:h-full">
        <ContentTransition key={pathname} direction={direction} leaving={leaving}>{children}</ContentTransition>
      </main>
    </div>
  );
}
