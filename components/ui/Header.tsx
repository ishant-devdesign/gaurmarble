"use client";

import { Menu, X, ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";

/* =========================
   Types
========================= */
type HeaderVariant = "home" | "catalogue" | "legacy" | "guides";

type Props = {
  variant: HeaderVariant;
};

/* =========================
   Component
========================= */
export default function Header({ variant }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();
  const headerRef = useRef<HTMLDivElement | null>(null);

  /* =========================
     Body scroll lock (mobile)
  ========================= */
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  /* =========================
     Tap outside to close
  ========================= */
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        mobileOpen &&
        headerRef.current &&
        !headerRef.current.contains(e.target as Node)
      ) {
        setMobileOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [mobileOpen]);

  /* =========================
     Variant logic
  ========================= */
  const isHome = variant === "home";
  const isCatalogue = variant === "catalogue";
  const isLegacy = variant === "legacy";

  const secondaryCTA = isCatalogue
    ? { label: "View Our Legacy", href: "/legacy" }
    : isLegacy
    ? { label: "Explore Catalogue", href: "/catalogue" }
    : variant === "guides" ? { label: "Explore Catalogue", href: "/catalogue" } : null;

  function handleMobileAction(action: "catalogue" | "legacy" | "inquire") {
    setMobileOpen(false);

    if (action === "inquire") {
      setTimeout(() => {
        document.getElementById("inquire")?.scrollIntoView({
          behavior: "smooth",
        });
      }, 300);
    } else {
      router.push(`/${action}`);
    }
  }

  /* =========================
     Render
  ========================= */
  return (
    <>
      {/* DESKTOP */}
      <header className="hidden lg:flex bg-white rounded-4xl px-9 py-6 justify-between items-center sticky top-3 h-20 z-50">
        <p className="text-xl font-medium leading-tight">
          <Link href={isHome ? "#hero" : "/"}>
            Gaur Marble <br /> & Granite
          </Link>
        </p>

        <nav className="flex items-center gap-5 xl:gap-10 text-3xl xl:text-4xl">
          {isHome ? (
            <>
              <Link href="/catalogue" className="font-thin hover:text-accent">
                Catalogue
              </Link>
              <Link href="/legacy" className="font-thin hover:text-accent">
                Legacy
              </Link>
              <Link href="/guides" className="font-thin hover:text-accent">Guides</Link>
              <a href="#inquire" className="font-thin hover:text-accent">
                Inquire
              </a>
            </>
          ) : (
            <>
              <Link
                href="/"
                className="flex items-center gap-2 font-thin hover:text-accent"
              >
                <ChevronLeft className="h-10 w-10 stroke-1" />
                Go Back Home
              </Link>

              {variant !== "guides" && <Link className="font-thin hover:text-accent" href="/guides">Guides</Link>}
              {secondaryCTA && (
                <Link
                  href={secondaryCTA.href}
                  className="font-thin hover:text-accent"
                >
                  {secondaryCTA.label}
                </Link>
              )}
            </>
          )}
        </nav>
      </header>

      {/* MOBILE */}
      <div className="lg:hidden h-15.5 sticky top-3 z-50">
        <motion.header
          ref={headerRef}
          animate={{
            borderRadius: mobileOpen ? "1.75rem" : "2rem",
            boxShadow: mobileOpen
              ? "0 10px 30px rgba(0,0,0,0.12)"
              : "0 0 0 rgba(0,0,0,0)",
          }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className={`relative bg-white p-3 border ${
            mobileOpen ? "border-badge-border" : "border-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-full hover:bg-gray-100"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <button
              onClick={() => router.push("/")}
              className="text-lg font-semibold"
            >
              Gaur Marble & Granite
            </button>

            <div className="w-8" />
          </div>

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
                  {isHome ? (
                    <>
                      <button
                        onClick={() => handleMobileAction("catalogue")}
                        className="rounded-full px-4 py-3 text-lg hover:bg-gray-100 text-left"
                      >
                        Catalogue
                      </button>
                      <button
                        onClick={() => handleMobileAction("legacy")}
                        className="rounded-full px-4 py-3 text-lg hover:bg-gray-100 text-left"
                      >
                        Legacy
                      </button>
                      <Link href="/guides" onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-3 text-lg hover:bg-gray-100">Guides</Link>
                      <button
                        onClick={() => handleMobileAction("inquire")}
                        className="rounded-full px-4 py-3 text-lg hover:bg-gray-100 text-left"
                      >
                        Inquire
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-3 px-4 py-3 text-lg hover:bg-gray-100 rounded-full"
                      >
                        <ChevronLeft className="h-6 w-6" />
                        Go Back Home
                      </Link>

                      {variant !== "guides" && <Link href="/guides" onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-3 text-lg hover:bg-gray-100">Guides</Link>}
                      {secondaryCTA && (
                        <Link
                          href={secondaryCTA.href}
                          onClick={() => setMobileOpen(false)}
                          className="px-4 py-3 text-lg hover:bg-gray-100 rounded-full"
                        >
                          {secondaryCTA.label}
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.header>
      </div>
    </>
  );
}
