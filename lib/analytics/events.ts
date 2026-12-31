export const MEASUREMENT_ID = "G-05S278BV47";
export const CONSENT_KEY = "gaur:analytics-consent:v1";
export const CONSENT_CHANGE = "gaur:analytics-consent";
export const OPEN_PREFERENCES = "gaur:analytics-preferences";
export const OFFICIAL_ORIGIN = "https://gaurmarble.com";
export const PUBLIC_PATHS = ["/", "/catalogue", "/legacy", "/guides", "/contact", "/privacy", "/catalogue-information"] as const;
type PublicPath = (typeof PUBLIC_PATHS)[number];
type Consent = "accepted" | "necessary";
type Placement = "shortlist" | "catalogue" | "inquire" | "footer" | "header";
export type AnalyticsEvents = {
  generate_lead: { lead_channel: "contact_form" };
  shortlist_add: { item_type: "stone" };
  contact_click: {
    contact_method: "email" | "phone" | "whatsapp";
    contact_placement: Placement;
  };
};
type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  "ga-disable-G-05S278BV47"?: boolean;
};
const runtime = () => window as AnalyticsWindow;
let enabled = false;
let lastPath: string | null = null;
let initialized = false;

export function publicLocation(origin: string, path: string) {
  const approved = PUBLIC_PATHS.includes(path as PublicPath) || /^\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path) && path.length <= 128 || /^\/catalogue\/stone\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path);
  return origin === OFFICIAL_ORIGIN && approved
    ? OFFICIAL_ORIGIN + path
    : null;
}

export function readConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "accepted" || value === "necessary" ? value : null;
  } catch {
    return null;
  }
}

export function setConsent(consent: Consent) {
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch {
    // Storage unavailable: don't activate optional tracking.
  }
  if (consent === "necessary") stopAnalytics(true);
  window.dispatchEvent(new Event(CONSENT_CHANGE));
}

export function stopAnalytics(clearCookies = false) {
  enabled = false;
  lastPath = null;
  if (typeof window === "undefined") return;
  runtime()["ga-disable-G-05S278BV47"] = true;
  if (!clearCookies) return;
  // Remove this site's GA cookies on an explicit opt-out.
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (name !== "_ga" && !name.startsWith("_ga_") && name !== "_gid") continue;
    document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax; Secure`;
    document.cookie = `${name}=; Max-Age=0; Path=/; Domain=gaurmarble.com; SameSite=Lax; Secure`;
  }
}

const titleFor: Record<PublicPath, string> = {
  "/": "Gaur Marble & Granite",
  "/catalogue": "Stone catalogue | Gaur Marble & Granite",
  "/legacy": "Our legacy | Gaur Marble & Granite",
  "/guides": "Stone guides | Gaur Marble & Granite",
  "/contact": "Contact | Gaur Marble & Granite",
  "/privacy": "Privacy | Gaur Marble & Granite",
  "/catalogue-information": "Catalogue information | Gaur Marble & Granite",
};

function publicTitle(path: string) {
  return titleFor[path as PublicPath] ?? (path.startsWith("/guides/") ? "Stone guide | Gaur Marble & Granite" : "Stone detail | Gaur Marble & Granite");
}

export function syncAnalytics(path: string) {
  const location = publicLocation(window.location.origin, path);
  if (!location || readConsent() !== "accepted") {
    stopAnalytics();
    return;
  }
  const pagePath = path;
  const w = runtime();
  w["ga-disable-G-05S278BV47"] = false;
  const safePage = { page_location: location, page_referrer: "", page_title: publicTitle(pagePath) };
  if (!initialized) {
    w.dataLayer ??= [];
    w.gtag = function () {
      // gtag's standard queue uses the arguments object.
      // eslint-disable-next-line prefer-rest-params -- standard Google tag queue format
      w.dataLayer!.push(arguments);
    };
    w.gtag("js", new Date());
    w.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    w.gtag("set", { allow_google_signals: false, allow_ad_personalization_signals: false });
    w.gtag("config", MEASUREMENT_ID, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ...safePage,
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    script.referrerPolicy = "no-referrer";
    document.head.appendChild(script);
    initialized = true;
  } else if (lastPath !== pagePath) {
    w.gtag?.("config", MEASUREMENT_ID, { send_page_view: false, ...safePage });
  }
  enabled = true;
  if (lastPath !== pagePath) {
    lastPath = pagePath;
    w.gtag?.("event", "page_view", { send_to: MEASUREMENT_ID, ...safePage });
  }
}

/** Runtime allowlist protects against accidental handoff of free text or identifiers. */
export function eventParams<K extends keyof AnalyticsEvents>(
  name: K,
  params: AnalyticsEvents[K],
): Record<string, string> | null {
  if (name === "generate_lead" && "lead_channel" in params && params.lead_channel === "contact_form")
    return { lead_channel: "contact_form" };
  if (name === "shortlist_add" && "item_type" in params && params.item_type === "stone")
    return { item_type: "stone" };
  if (name === "contact_click" && "contact_method" in params &&
      ["email", "phone", "whatsapp"].includes(params.contact_method) &&
      ["shortlist", "catalogue", "inquire", "footer", "header"].includes(params.contact_placement))
    return { contact_method: params.contact_method, contact_placement: params.contact_placement };
  return null;
}

export function trackAnalytics<K extends keyof AnalyticsEvents>(name: K, params: AnalyticsEvents[K]) {
  if (typeof window === "undefined" || !enabled || readConsent() !== "accepted") return;
  const location = publicLocation(window.location.origin, window.location.pathname);
  const safe = eventParams(name, params);
  if (!location || !safe || !runtime().gtag) return;
  try {
    runtime().gtag?.("event", name, {
      send_to: MEASUREMENT_ID,
      page_location: location,
      page_referrer: "",
      page_title: publicTitle(window.location.pathname),
      ...safe,
    });
  } catch {
    // Optional measurement must never interrupt the user's action.
  }
}
