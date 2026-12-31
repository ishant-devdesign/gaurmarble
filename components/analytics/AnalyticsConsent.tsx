"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CONSENT_CHANGE, CONSENT_KEY, OPEN_PREFERENCES, readConsent, setConsent, stopAnalytics, syncAnalytics, trackAnalytics } from "@/lib/analytics/events";

export function CookieSettingsButton() {
  return (
    <button type="button" className="cursor-pointer hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      onClick={() => window.dispatchEvent(new Event(OPEN_PREFERENCES))}>
      Cookie settings
    </button>
  );
}

export default function AnalyticsConsent() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const consent = readConsent();
      setOpen(consent === null);
      try { syncAnalytics(pathname); } catch { stopAnalytics(); }
    };
    const show = () => setOpen(true);
    const crossTab = (event: StorageEvent) => {
      if (event.key === CONSENT_KEY || event.key === null) refresh();
    };
    const contactClick = (event: MouseEvent) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[data-gaur-contact]");
      const method = anchor?.dataset.gaurContact;
      const placement=anchor?.dataset.gaurContactPlacement==="inquire"?"inquire":"footer";
      if (method === "email" || method === "phone")
        trackAnalytics("contact_click", { contact_method: method, contact_placement: placement });
    };
    refresh();
    window.addEventListener(CONSENT_CHANGE, refresh);
    window.addEventListener(OPEN_PREFERENCES, show);
    window.addEventListener("storage", crossTab);
    document.addEventListener("click", contactClick);
    return () => {
      window.removeEventListener(CONSENT_CHANGE, refresh);
      window.removeEventListener(OPEN_PREFERENCES, show);
      window.removeEventListener("storage", crossTab);
      document.removeEventListener("click", contactClick);
    };
  }, [pathname]);

  // Disable collection when leaving the public layout (including navigation to admin).
  useEffect(() => () => stopAnalytics(), []);

  const choose = (consent: "accepted" | "necessary") => {
    setConsent(consent);
    setOpen(false);
  };

  if (!open) return null;
  return (
    <aside aria-label="Cookie preferences" className="fixed bottom-3 left-3 right-3 md:left-auto md:max-w-md z-[100] rounded-3xl border border-input-border bg-white p-5 shadow-xl text-black">
      <h2 className="text-2xl font-medium">Your privacy</h2>
      <p className="mt-2 text-base leading-relaxed text-neutral-700">
        Optional Google Analytics helps us understand which pages and inquiry features are useful. It is off unless you allow it. We do not send form details, shortlist contents, or advertising data. You can change your choice in Cookie settings.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="flex-1 rounded-full border border-neutral-400 px-4 py-3 font-medium focus-visible:ring-2 focus-visible:ring-accent" onClick={() => choose("necessary")}>Necessary only</button>
        <button type="button" className="flex-1 rounded-full border border-neutral-400 px-4 py-3 font-medium focus-visible:ring-2 focus-visible:ring-accent" onClick={() => choose("accepted")}>Allow analytics</button>
      </div>
    </aside>
  );
}
