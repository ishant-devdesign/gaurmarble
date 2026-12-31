"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Eye, Pencil } from "lucide-react";

export default function EditorShell({
  left,
  right,
  finished = false,
  step = 1,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  finished?: boolean;
  step?: number;
}) {
  const reduce = useReducedMotion();
  const [transitionStep,setTransitionStep]=useState({step,direction:1});
  const direction=step===transitionStep.step?transitionStep.direction:step>transitionStep.step?1:-1;
  if(step!==transitionStep.step)setTransitionStep({step,direction});
  const editorContent=<motion.div key={step} initial={reduce?false:{opacity:0,y:direction*8,filter:"blur(3px)"}} animate={{opacity:1,y:0,filter:"blur(0px)"}} transition={{duration:reduce?0:.25,ease:[.22,1,.36,1]}} className="h-full min-h-0 min-w-0">{left}</motion.div>;
  const [isMobile, setIsMobile] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mobileHeight,setMobileHeight]=useState<number|null>(null);

  useEffect(() => {
    const media=window.matchMedia("(max-width: 1023px)");
    const handler=()=>setIsMobile(media.matches);
    handler();
    media.addEventListener("change",handler);
    return()=>media.removeEventListener("change",handler);
  }, []);

  useEffect(()=>{
    if(!isMobile)return;
    // On-screen keyboards shrink the visible viewport differently across
    // browsers. Keep the editor and its action row inside the visible area.
    const viewport=window.visualViewport;
    const update=()=>setMobileHeight(Math.round(viewport?.height??window.innerHeight));
    update();
    viewport?.addEventListener("resize",update);
    window.addEventListener("resize",update);
    return()=>{viewport?.removeEventListener("resize",update);window.removeEventListener("resize",update);};
  },[isMobile]);

  /* ---------------- DESKTOP ---------------- */
  if (!isMobile) {
    return (
      <motion.div
        layout={finished}
        className="flex h-screen p-3"
        animate={{ gap: finished ? 0 : 12 }}
        transition={{ duration: reduce ? 0 : 0.3, ease: "easeInOut" }}
      >
        {/* LEFT */}
        <AnimatePresence>
          {!finished && (
            <motion.div
              layout={false}
              initial={false}
              animate={{ opacity: 1, width: "50%" }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: reduce ? 0 : 0.3, ease: "easeInOut" }}
              className="bg-card-background rounded-4xl p-6 mr-3 h-full"
            >
              {editorContent}
            </motion.div>
          )}
        </AnimatePresence>

        {/* RIGHT */}
        <motion.div
          layout={finished}
          transition={{ duration: reduce ? 0 : 0.3, ease: "easeInOut" }}
          className="bg-card-background rounded-4xl flex-1 h-full p-6"
          style={{
            backgroundImage: "url('/blackmarble-optimized.webp')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {right}
        </motion.div>
      </motion.div>
    );
  }

  /* ---------------- MOBILE ---------------- */
  const showPreview=finished||previewOpen;
  return (
    <div data-mobile-entry-shell className="flex h-dvh min-h-0 min-w-0 flex-col gap-2 overflow-hidden p-2"
      style={{height:mobileHeight? `${mobileHeight}px` : undefined,paddingBottom:"max(.5rem, env(safe-area-inset-bottom))"}}>
      {/* The editor stays mounted while inspecting the preview. Only one
          scrollable pane is visible and its footer is never under a sheet. */}
      {!finished&&<div id="mobile-entry-editor" hidden={showPreview} inert={showPreview||undefined}
        className={`min-h-0 min-w-0 flex-1 rounded-3xl bg-card-background p-3 ${showPreview?"hidden":"flex flex-col"}`}>
        {editorContent}
      </div>}
      {showPreview&&<motion.div id="mobile-entry-preview" initial={reduce?false:{opacity:0,y:8}} animate={{opacity:1,y:0}}
        transition={{duration:reduce?0:.2}} className="min-h-0 min-w-0 flex-1 overflow-y-auto rounded-3xl bg-black px-3 pb-3"
        style={{backgroundImage:"url('/blackmarble-optimized.webp')",backgroundSize:"cover",backgroundPosition:"center"}}>
        {right}
      </motion.div>}
      {!finished&&<button type="button" aria-expanded={showPreview} aria-controls={showPreview?"mobile-entry-preview":"mobile-entry-editor"}
        onClick={()=>setPreviewOpen(value=>!value)}
        className="min-h-12 shrink-0 rounded-full bg-black px-4 py-3 text-base font-medium text-white flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-accent">
        {showPreview?<><Pencil size={19}/>Back to editing</>:<><Eye size={19}/>Show preview</>}
      </button>}
    </div>
  );
}
