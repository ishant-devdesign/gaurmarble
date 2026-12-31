import type { Metadata } from "next";
export const SITE_URL = "https://gaurmarble.com";
const BRAND = "Gaur Marble & Granite";
export const publicPages = {
  "/": {
    title: "Gaur Marble & Granite | Marble and Granite in Faridabad",
    description: "Explore Gaur Marble & Granite in Faridabad’s Sector 21C Marble Market. Browse natural stones, shortlist materials and request a quote.",
  },
  "/catalogue": {
    title: "Marble & Granite Catalogue | Gaur Marble & Granite",
    description: "Explore the Gaur Marble & Granite stone library, browse our catalogue and shortlist materials for your next project.",
  },
  "/contact": {
    title: "Contact Gaur Marble & Granite | Faridabad Marble Market",
    description: "Contact Gaur Marble & Granite in Sector 21C, Faridabad. Ask about stone availability, specifications and pricing or find the showroom on Google Maps.",
  },
  "/legacy": {
    title: "Our Legacy and Craft | Gaur Marble & Granite",
    description: "Discover the history and approach of Gaur Marble & Granite and our philosophy of bringing timeless stone to modern spaces.",
  },
} as const;

export function pageMetadata(path: keyof typeof publicPages): Metadata {
  const { title, description } = publicPages[path];
  const url = SITE_URL + (path === "/" ? "" : path);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: BRAND, images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: BRAND }], type: "website" },
    twitter: { card: "summary_large_image", title, description, images: ["/og-image.jpg"] },
  };
}
