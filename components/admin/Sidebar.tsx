"use client";

import { usePathname, useRouter } from "next/navigation";
import { Box, LogOut, Tags, Menu, X, Mailbox, Settings, BookOpenText } from "lucide-react";
import { signOutHere } from "@/lib/admin/session-client";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";

const NAV_ITEMS = [
  {
    label: "Catalogue",
    href: "/admin/inventory",
    icon: <Box size={20} />,
  },
  {
    label: "Tags",
    href: "/admin/tags",
    icon: <Tags size={20} />,
  },
  {
    label: "Guides",
    href: "/admin/guides",
    icon: <BookOpenText size={20} />,
  },
  {
    label: "Messages",
    href: "/admin/messages",
    icon: <Mailbox size={20} />,
  },
  {
    label: "Settings",
    href: "/admin/settings",
    icon: <Settings size={20} />,
  },
];

export default function Sidebar({ onNavigate }: { onNavigate?: (href: string) => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = (href: string) => onNavigate ? onNavigate(href) : router.push(href);

  async function handleLogout() {
    await signOutHere();
  }

  return (
    <>
      {/* =======================
          DESKTOP SIDEBAR (unchanged)
         ======================= */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-card-background rounded-4xl flex-col p-3 gap-6">
        <span className="text-xl font-semibold p-3 leading-none">
          Gaur Marble
          <br /> & Granite
        </span>

        <nav className="flex flex-col gap-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);

            return (
              <button
                key={item.href}
                type="button" aria-current={isActive?"page":undefined} onClick={() => navigate(item.href)}
                className={`flex items-center rounded-full py-3 gap-3 text-xl px-6
                  ${
                    isActive
                      ? "bg-black text-white font-medium"
                      : "text-gray-700 hover:bg-gray-100"
                  }
                `}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          onClick={handleLogout}
          className="flex items-center rounded-3xl p-6 gap-3 text-xl text-rose-600 bg-white hover:bg-rose-50"
        >
          <LogOut size={20} />
          Logout
        </button>
      </aside>

      {/* =======================
          MOBILE TOP BAR
         ======================= */}
      <div data-admin-topbar className="lg:hidden relative shrink-0 h-[72px] z-500">
        <aside
          className={`lg:hidden absolute inset-x-0 w-full rounded-4xl p-3 top-0 z-50 bg-card-background transition-all ${
            mobileOpen
              ? "border border-badge-border"
              : "border border-card-background"
          }`}
        >
          {/* Top row */}
          <div className="flex min-h-[46px] items-center justify-between gap-1">
            <button
              type="button" aria-label={mobileOpen?"Close admin navigation":"Open admin navigation"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((v) => !v)}
              className="shrink-0 p-3 rounded-full hover:bg-gray-100"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <span className="min-w-0 text-base sm:text-lg font-semibold leading-tight text-center">
              Gaur Marble & Granite
            </span>

            <button
              type="button" aria-label="Sign out" onClick={handleLogout}
              className="shrink-0 p-3 rounded-full text-rose-600 hover:bg-rose-50"
            >
              <LogOut size={20} />
            </button>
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
                  {NAV_ITEMS.map((item) => {
                    const isActive = pathname.startsWith(item.href);

                    return (
                      <button
                        key={item.href}
                        type="button" aria-current={isActive?"page":undefined}
                        onClick={() => {
                          navigate(item.href);
                          setMobileOpen(false);
                        }}
                        className={`flex items-center gap-3 rounded-full px-4 py-3 text-lg
                ${
                  isActive
                    ? "bg-black text-white font-medium"
                    : "text-gray-700 hover:bg-gray-100"
                }
              `}
                      >
                        {item.icon}
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>
    </>
  );
}
