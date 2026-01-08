"use client";

import { motion } from "framer-motion";

export default function AdminLoading() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background rounded-3xl">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="flex flex-col items-center gap-4"
      >
        {/* Spinner */}
        <div className="h-10 w-10 rounded-full border-2 border-muted border-t-black animate-spin" />

        {/* Text */}
        <div className="text-sm text-muted-foreground tracking-wide">
          Loading…
        </div>
      </motion.div>
    </div>
  );
}
