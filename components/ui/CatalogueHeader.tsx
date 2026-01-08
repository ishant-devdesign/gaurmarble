"use client";

import { ChevronLeft, Menu, X } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";
import Link from "next/link";

export default function CatalogueHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const isCatalogue = pathname.startsWith("/catalogue");
  const isLegacy = pathname.startsWith("/legacy");

  const secondaryCTA = isCatalogue
    ? { label: "View Our Legacy", href: "/legacy" }
    : isLegacy
    ? { label: "Explore Catalogue", href: "/catalogue" }
    : null;

  return (
    <>
      {/* DESKTOP */}
      <header className="hidden lg:flex bg-white rounded-4xl px-9 py-6 justify-between items-center sticky top-3 h-20 z-50">
        <h1 className="text-xl font-medium">
          <Link href="/">
            Gaur Marble <br /> & Granite
          </Link>
        </h1>

        <nav className="flex items-center gap-10 text-4xl">
          <Link
            href="/"
            className="flex items-center gap-2 font-thin hover:text-accent"
          >
            <ChevronLeft className="h-10 w-10 stroke-1" />
            Go Back Home
          </Link>

          {secondaryCTA && (
            <Link
              href={secondaryCTA.href}
              className="font-thin hover:text-accent"
            >
              {secondaryCTA.label}
            </Link>
          )}
        </nav>
      </header>

      {/* MOBILE */}
      <div className="lg:hidden sticky top-3 z-50">
        <header
          className={`relative bg-white rounded-4xl p-3 transition-all ${
            mobileOpen ? "border border-badge-border" : "border border-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-full hover:bg-gray-100"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <Link href="/" className="text-lg font-semibold">
              Gaur Marble & Granite
            </Link>

            <div className="w-8" />
          </div>

          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
              >
                <div className="mt-4 border-t border-input-border pt-3 flex flex-col gap-2">
                  <Link
                    href="/"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-lg hover:bg-gray-100 rounded-full"
                  >
                    <ChevronLeft className="h-6 w-6" />
                    Go Back Home
                  </Link>

                  {secondaryCTA && (
                    <Link
                      href={secondaryCTA.href}
                      onClick={() => setMobileOpen(false)}
                      className="px-4 py-3 text-lg hover:bg-gray-100 rounded-full"
                    >
                      {secondaryCTA.label}
                    </Link>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      </div>
    </>
  );
}
