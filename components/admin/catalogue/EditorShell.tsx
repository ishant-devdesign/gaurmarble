"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronUp } from "lucide-react";

export default function EditorShell({
  left,
  right,
  finished = false,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  finished?: boolean;
}) {
  const reduce = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 1024);
    handler();
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  useEffect(() => {
    if (finished) {
      setPreviewOpen(true);
    }
  }, [finished]);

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
              {left}
            </motion.div>
          )}
        </AnimatePresence>

        {/* RIGHT */}
        <motion.div
          layout={finished}
          transition={{ duration: reduce ? 0 : 0.3, ease: "easeInOut" }}
          className="bg-card-background rounded-4xl flex-1 h-full p-6"
          style={{
            backgroundImage: "url('/blackmarble.png')",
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
  return (
    <div className="relative h-screen overflow-hidden p-3">
      {/* TOP: Editor */}
      <AnimatePresence>
        {!finished && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
            className="
        bg-card-background rounded-4xl p-6
        h-[calc(100vh-100px)]
        overflow-y-auto
      "
          >
            {left}
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM PREVIEW SHEET */}
      <AnimatePresence>
        <motion.div
          initial={false}
          animate={{
            y: finished ? "12px" : previewOpen ? "12px" : "calc(100% - 76px)",
          }}
          transition={{
            ...(reduce ? {duration:0} : {type:"spring",stiffness:320,damping:32} as const),
          }}
          className="
          absolute inset-x-0 bottom-0 z-40
          bg-card-background mx-2
          rounded-t-4xl
          shadow-2xl
          flex flex-col
          h-full
        "
          style={{
            backgroundImage: "url('/blackmarble.png')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {/* HANDLE (always visible) */}
          <button
            aria-expanded={previewOpen || finished}
            disabled={finished}
            onClick={() => {
              if (!finished) setPreviewOpen((v) => !v);
            }}
            className={`
    flex flex-col items-center pt-3 shrink-0 overflow-hidden
    ${finished ? "opacity-0 pointer-events-none h-0" : ""}
  `}
          >
            <ChevronUp
              className={`transition-transform duration-300 text-white ${
                previewOpen ? "rotate-180" : ""
              }`}
            />
            <div className="text-white text-sm">Click to see preview</div>
          </button>

          {/* PREVIEW CONTENT */}
          <div className="flex-1 overflow-y-auto px-3 pb-4">{right}</div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
