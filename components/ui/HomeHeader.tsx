"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function HomeHeader() {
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
          <ul className="flex gap-8 text-black">
            <li className="hover:text-accent cursor-pointer font-thin">
              Catalogue
            </li>
            <li className="hover:text-accent cursor-pointer font-thin">
              Legacy
            </li>
            <li className="hover:text-accent cursor-pointer font-thin">
              Inquire
            </li>
          </ul>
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

            {/* spacer for symmetry */}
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
                <div className="mt-4 border-t border-input-border pt-3 flex flex-col gap-2">
                  {["Catalogue", "Legacy", "Inquire"].map((item) => (
                    <a
                      key={item}
                      href={
                        item === "Catalogue"
                          ? "/catalogue"
                          : `#${item.toLowerCase()}`
                      }
                      onClick={() => setMobileOpen(false)}
                      className="rounded-full px-4 py-3 text-lg hover:bg-gray-100"
                    >
                      {item}
                    </a>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      </div>
    </>
  );
}
