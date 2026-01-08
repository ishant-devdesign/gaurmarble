"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function HomeHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();

  function handleMobileNav(id: string) {
    setMobileOpen(false);

    if (id === "inquire") {
      setTimeout(() => {
        const el = document.getElementById("inquire");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 300);
    } else if (id === "catalogue") {
      router.push("/catalogue");
    } else if (id === "legacy") {
      router.push("/legacy");
    }
  }

  return (
    <>
      {/* DESKTOP */}
      <header className="hidden lg:flex bg-white rounded-4xl px-9 py-6 justify-between items-center sticky top-3 h-20 z-50">
        <h1 className="text-xl text-black font-medium leading-tight">
          <a href="#hero">
            Gaur Marble <br /> & Granite
          </a>
        </h1>

        <nav className="text-4xl">
          <ul className="flex gap-8 text-black">
            <li>
              <Link
                href="/catalogue"
                className="hover:text-accent cursor-pointer font-thin"
              >
                Catalogue
              </Link>
            </li>
            <li>
              <Link
                href="/legacy"
                className="hover:text-accent cursor-pointer font-thin"
              >
                Legacy
              </Link>
            </li>
            <li>
              <a
                href="#inquire"
                className="hover:text-accent cursor-pointer font-thin"
              >
                Inquire
              </a>
            </li>
          </ul>
        </nav>
      </header>

      {/* MOBILE */}
      <div className="lg:hidden h-15.5 sticky top-3 z-50">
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

            <button
              onClick={() => router.push("/#hero")}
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
                  {[
                    { label: "Catalogue", id: "catalogue" },
                    { label: "Legacy", id: "legacy" },
                    { label: "Inquire", id: "inquire" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleMobileNav(item.id)}
                      className="text-left rounded-full px-4 py-3 text-lg hover:bg-gray-100"
                    >
                      {item.label}
                    </button>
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
