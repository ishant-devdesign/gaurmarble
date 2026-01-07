"use client";

import { ChevronLeft, Menu, X } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function CatalogueHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* =======================
          DESKTOP HEADER
         ======================= */}
      <header className="hidden lg:flex bg-white rounded-4xl px-9 py-6 justify-between items-center sticky top-3 h-20 z-50">
        <h1 className="text-xl text-black font-medium leading-tight">
          Gaur Marble <br /> & Granite
        </h1>

        <nav className="text-4xl">
          <a
            href="/"
            className="hover:text-accent cursor-pointer font-thin flex items-center gap-2"
          >
            <ChevronLeft className="h-12 w-12 stroke-1" />
            Go Back to Home
          </a>
        </nav>
      </header>

      {/* =======================
          MOBILE HEADER
         ======================= */}
      <div className="lg:hidden h-15.5 sticky top-3 z-50">
        <header
          className={`relative bg-white rounded-4xl p-3 transition-all ${
            mobileOpen ? "border border-badge-border" : "border border-white"
          }`}
        >
          {/* Top row */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-full hover:bg-gray-100"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <span className="text-lg font-semibold leading-none text-center">
              Gaur Marble & Granite
            </span>

            <div className="w-8" />
          </div>

          {/* Expandable menu */}
          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="overflow-hidden"
              >
                <div className="mt-4 border-t border-input-border pt-3">
                  <a
                    href="/"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 rounded-full px-4 py-3 text-lg hover:bg-gray-100"
                  >
                    <ChevronLeft className="h-6 w-6" />
                    Go Back to Home
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      </div>
    </>
  );
}
