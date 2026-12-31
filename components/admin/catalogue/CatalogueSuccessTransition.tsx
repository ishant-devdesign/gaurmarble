"use client";
import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, type ReactNode } from "react";

/** Mount only after every catalogue mutation is confirmed. Use the real
 * preview as the animated card, not a placeholder or invented stock image. */
export default function CatalogueSuccessTransition({ children, onComplete }: { children: ReactNode; onComplete: () => void }) {
  const reduced = useReducedMotion();
  const completed = useRef(false);
  const finish = useCallback(() => {
    if (completed.current) return;
    completed.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    // Reduced-motion preferences skip the decorative transition entirely.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    // Guarantee navigation if animations are interrupted or throttled.
    const timer = window.setTimeout(finish, 760);
    return () => window.clearTimeout(timer);
  }, [finish]);

  return (
    <motion.div data-catalogue-success className="relative w-full max-w-sm origin-center"
      style={{ transformPerspective: 900, transformStyle: "preserve-3d" }}
      initial={reduced ? false : { opacity: 1, scale: 1, y: 0, rotateX: 0 }}
      animate={reduced ? { opacity: 1, scale: 1, y: 0, rotateX: 0 } : {
        opacity: [1, 1, 1, 0],
        scale: [1, 1.025, .96, .84],
        y: [0, -5, 30, 108],
        rotateX: [0, -6, 4, 12],
      }}
      transition={{ duration: reduced ? 0 : .58, times: [0, .28, .69, 1], ease: "easeInOut" }}
      onAnimationComplete={finish}
    >
      {children}
      {!reduced && [
        { top: "6%", left: "12%", delay: .05, size: 18 },
        { top: "17%", left: "87%", delay: .11, size: 16 },
        { top: "62%", left: "94%", delay: .15, size: 13 },
      ].map((glint, index) => (
        <motion.span key={index} aria-hidden="true" className="absolute pointer-events-none text-accent drop-shadow-sm"
          style={{ top: glint.top, left: glint.left }}
          initial={{ opacity: 0, scale: .35 }}
          animate={{ opacity: [0, .9, 0], scale: [.35, 1, .6] }}
          transition={{ duration: .34, delay: glint.delay, times: [0, .45, 1] }}>
          <Sparkles size={glint.size} strokeWidth={1.25} />
        </motion.span>
      ))}
    </motion.div>
  );
}
