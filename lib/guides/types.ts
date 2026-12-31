export type GuideBlock =
  | { type: "heading"; text: string; level?: 2 | 3 }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered?: boolean; items: string[] }
  | { type: "callout"; title: string; text: string }
  | { type: "quote"; text: string; attribution?: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "image"; src: string; alt: string; caption?: string; width?: number; height?: number }
  | { type: "checklist"; items: string[] }
  | { type: "accordion"; items: { title: string; text: string }[] }
  | { type: "two-columns"; left: string; right: string }
  | { type: "gallery"; images: { src: string; alt: string; caption?: string; width?: number; height?: number }[] }
  | { type: "metric"; value: string; label: string; detail?: string }
  | { type: "timeline"; items: { title: string; text: string }[] }
  | { type: "stepper"; items: { title: string; text: string }[] }
  | { type: "video"; src: string; title: string; caption: string }
  | { type: "divider" }
  | { type: "link"; label: string; href: string };

export type Guide = {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  publishedAt: string | null;
  updatedAt: string | null;
  blocks: GuideBlock[];
  sources?: { label: string; href: string }[];
  relatedSlugs?: string[];
  cover?: { src: string; alt: string };
};

export type GuideSummary = Omit<Guide, "blocks" | "sources" | "relatedSlugs">;
