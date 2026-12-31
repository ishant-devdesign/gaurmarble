import type { Metadata } from "next";
export const SITE_URL = "https://gaurmarble.com";
const BRAND = "Gaur Marble & Granite";
export const publicPages = {
  "/": {
    title: "Gaur Marble & Granite | Marble and Granite Stone Catalogue",
    description: "Discover Gaur Marble & Granite, explore our curated natural stone catalogue and inquire about materials for your architectural project.",
  },
  "/catalogue": {
    title: "Marble & Granite Catalogue | Gaur Marble & Granite",
    description: "Explore the Gaur Marble & Granite stone library, browse our catalogue and shortlist materials for your next project.",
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
