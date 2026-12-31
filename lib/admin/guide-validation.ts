import type { Guide, GuideBlock } from "@/lib/guides/types";

export const GUIDE_LIMITS = { title: 140, slug: 100, excerpt: 320, category: 80, blocks: 100, body: 6000, short: 240, cells: 400, rows: 30, columns: 8, items: 30, gallery: 12, links: 20, related: 12, uniqueMedia: 80, bytes: 512 * 1024 } as const;
export const GUIDE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const GUIDE_STATUS = ["draft", "published"] as const;
export type GuideStatus = typeof GUIDE_STATUS[number];
export type GuideDocument = Pick<Guide, "slug" | "title" | "excerpt" | "category" | "blocks"> & {
  status: GuideStatus;
  cover: { src: string; alt: string } | null;
  sources: { label: string; href: string }[];
  relatedSlugs: string[];
};
export const GUIDE_LOCAL_IMAGES = [
  { src: "/legacy-dark-marble.webp", alt: "Dark natural stone surface", label: "Dark stone" },
  { src: "/carrara-statuarietto-close-up.jpg", alt: "Light marble with grey veining", label: "Veined marble" },
  { src: "/blackmarble.png", alt: "Black natural stone", label: "Black stone" },
  { src: "/guides/marble-vs-granite.webp", alt: "Contrasting light marble and dark granite surfaces", label: "Marble versus granite cover" },
  { src: "/guides/stone-finishes.webp", alt: "Stone surfaces with different finishes", label: "Stone finishes cover" },
  { src: "/guides/stone-care.webp", alt: "Natural stone surface care", label: "Stone care cover" },
  { src: "/guides/measure-for-stone-quotation.webp", alt: "Stone project planning and measurements", label: "Measurement guide cover" },
  { src: "/guides/buying-natural-stone.webp", alt: "Natural stone slabs", label: "Buying stone cover" },
] as const;
export const GUIDE_BLOCK_TYPES = ["heading", "paragraph", "list", "checklist", "callout", "quote", "divider", "table", "accordion", "two-columns", "image", "gallery", "link", "metric", "timeline", "stepper", "video"] as const;
export type GuideBlockType = typeof GUIDE_BLOCK_TYPES[number];

export class GuideValidationError extends Error {}

function fail(label: string, message: string): never {
  throw new GuideValidationError(`${label}: ${message}`);
}
function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return fail(label, "expected an object");
  return value as Record<string, unknown>;
}
function string(value: unknown, label: string, max: number, required = true): string {
  if (typeof value !== "string") return fail(label, "expected text");
  // Keep prose as plain text; render only as React text. Reject invisible
  // control characters (LF/TAB are allowed) rather than accepting markup.
  if (/[\x00-\x08\x0b-\x1f\x7f]/.test(value)) return fail(label, "invalid control character");
  const text = value.trim();
  if (text.length > max) return fail(label, `maximum ${max} characters`);
  if (required && !text) return fail(label, "required");
  return text;
}
function optional(value: unknown, label: string, max: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  return string(value, label, max, false) || undefined;
}
function array(value: unknown, label: string, max: number, min = 0): unknown[] {
  if (!Array.isArray(value) || value.length > max || value.length < min) return fail(label, `expected ${min}–${max} items`);
  return value;
}
function texts(value: unknown, label: string, maxItems: number, maxText: number, required: boolean): string[] {
  return array(value, label, maxItems, required ? 1 : 0).map((v, i) => string(v, `${label} ${i + 1}`, maxText, required));
}
function safeLink(value: unknown, label: string, required: boolean): string {
  const href = string(value, label, 2048, required);
  if (!href) return "";
  if (/\s|\\/.test(href)) return fail(label, "URL must not contain whitespace or backslashes");
  if (href.startsWith("/") && !href.startsWith("//")) {
    try {
      const parsed = new URL(href, "https://gaurmarble.com");
      if (parsed.origin === "https://gaurmarble.com" && !/%(?:2f|5c|0[0-9a-f]|1[0-9a-f])/i.test(href)) return href;
    } catch { /* invalid */ }
    return fail(label, "invalid internal link");
  }
  try {
    const parsed = new URL(href);
    if (href.startsWith("https://") && parsed.protocol === "https:" && parsed.hostname && !parsed.username && !parsed.password && !parsed.port) return parsed.href;
  } catch { /* invalid */ }
  return fail(label, "use an HTTPS link or a local path beginning with /");
}
/** Structural media restriction. Server writes additionally verify all remote
 * URLs belong to published catalogue entries; no arbitrary external images. */
export function isGuideUploadUrl(src: string, supabaseOrigin: string): boolean {
  try {
    if (/\s|\\|%/.test(src)) return false;
    const parsed = new URL(src);
    return parsed.protocol==="https:" && parsed.href===src && parsed.origin===new URL(supabaseOrigin).origin &&
      !parsed.username && !parsed.password && !parsed.search && !parsed.hash &&
      /^\/storage\/v1\/object\/public\/guide-images\/guides\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$/.test(parsed.pathname);
  } catch { return false; }
}
export function isGuideImageUrl(src: string, supabaseOrigin: string): boolean {
  if (GUIDE_LOCAL_IMAGES.some(image => image.src === src) || isGuideUploadUrl(src, supabaseOrigin)) return true;
  try {
    if (/\s|\\|%/.test(src)) return false;
    const parsed = new URL(src);
    const approved = new URL(supabaseOrigin);
    const prefix = "/storage/v1/object/public/catalogue-images/catalogue/";
    return parsed.protocol === "https:" && parsed.origin === approved.origin && !parsed.username && !parsed.password &&
      !parsed.search && !parsed.hash && parsed.pathname.startsWith(prefix) &&
      /^[a-zA-Z0-9._/-]+\.(?:jpe?g|png|webp)$/i.test(parsed.pathname.slice(prefix.length)) &&
      !(/[\/](?:\.{1,2})(?:\/|$)/.test(src));
  } catch { return false; }
}
type ImageFields = { src: string; alt: string; caption?: string; width?: number; height?: number };
/** Video objects must be owned by the existing catalogue storage bucket.
 * The API also checks the exact object exists and has the expected video MIME type.
 * Local approved video paths can be allowlisted when a site asset is provided. */
export const GUIDE_LOCAL_VIDEOS: readonly string[] = [];
export function isGuideVideoUrl(src: string, supabaseOrigin: string): boolean {
  if (GUIDE_LOCAL_VIDEOS.includes(src)) return true;
  try {
    if (/\s|\\|%/.test(src)) return false;
    const parsed = new URL(src);
    const prefix = "/storage/v1/object/public/catalogue-images/catalogue/";
    return parsed.protocol === "https:" && parsed.origin === new URL(supabaseOrigin).origin &&
      !parsed.username && !parsed.password && !parsed.search && !parsed.hash &&
      parsed.pathname.startsWith(prefix) && /^[a-zA-Z0-9._/-]+\.(?:mp4|webm)$/i.test(parsed.pathname.slice(prefix.length)) &&
      !(/[\/](?:\.{1,2})(?:\/|$)/.test(src));
  } catch { return false; }
}
function imageFields(value: unknown, label: string, required: boolean, origin: string): ImageFields {
  const obj = object(value, label);
  const src = string(obj.src, `${label} image`, 2048, required);
  if (src && !isGuideImageUrl(src, origin)) return fail(label, "select an approved catalogue, site or uploaded image");
  const alt = string(obj.alt, `${label} alt text`, GUIDE_LIMITS.short, required);
  const caption = optional(obj.caption, `${label} caption`, GUIDE_LIMITS.body);
  let dimensions: { width?: number; height?: number } = {};
  if (obj.width !== undefined || obj.height !== undefined) {
    if (typeof obj.width !== "number" || typeof obj.height !== "number" ||
      !Number.isInteger(obj.width) || !Number.isInteger(obj.height) ||
      obj.width < 1 || obj.height < 1 || obj.width > 8192 || obj.height > 8192)
      return fail(label, "image dimensions must be whole numbers between 1 and 8192");
    dimensions = { width: obj.width, height: obj.height };
  }
  return { src, alt, ...(caption ? { caption } : {}), ...dimensions };
}
function pairItems(value: unknown, label: string, required: boolean): { title: string; text: string }[] {
  return array(value, label, GUIDE_LIMITS.items, required ? 1 : 0).map((item, i) => {
    const o = object(item, `${label} ${i + 1}`);
    return { title: string(o.title, `${label} ${i + 1} title`, GUIDE_LIMITS.short, required), text: string(o.text, `${label} ${i + 1} text`, GUIDE_LIMITS.body, required) };
  });
}
function validatedBlock(input: unknown, position: number, required: boolean, origin: string): GuideBlock {
  const b = object(input, `Block ${position}`);
  const label = `Block ${position} (${typeof b.type === "string" ? b.type : "unknown"})`;
  const short = (key: string) => string(b[key], `${label} ${key}`, GUIDE_LIMITS.short, required);
  const body = (key: string) => string(b[key], `${label} ${key}`, GUIDE_LIMITS.body, required);
  switch (b.type) {
    case "heading":
      if (b.level !== undefined && b.level !== 2 && b.level !== 3) return fail(label, "heading level must be 2 or 3");
      return { type: "heading", text: short("text"), level: b.level === 3 ? 3 : 2 };
    case "paragraph": return { type: "paragraph", text: body("text") };
    case "list":
      if (b.ordered !== undefined && typeof b.ordered !== "boolean") return fail(label, "invalid list style");
      return { type: "list", ordered: b.ordered === true, items: texts(b.items, label, GUIDE_LIMITS.items, GUIDE_LIMITS.body, required) };
    case "checklist": return { type: "checklist", items: texts(b.items, label, GUIDE_LIMITS.items, GUIDE_LIMITS.body, required) };
    case "callout": return { type: "callout", title: short("title"), text: body("text") };
    case "quote": {
      const attribution = optional(b.attribution, `${label} attribution`, GUIDE_LIMITS.short);
      return { type: "quote", text: body("text"), ...(attribution ? { attribution } : {}) };
    }
    case "divider": return { type: "divider" };
    case "table": {
      const headers = array(b.headers, `${label} headers`, GUIDE_LIMITS.columns, 1).map((v, i) =>
        string(v, `${label} header ${i + 1}`, GUIDE_LIMITS.short, required));
      const rows = array(b.rows, `${label} rows`, GUIDE_LIMITS.rows, required ? 1 : 0).map((row, r) =>
        array(row, `${label} row ${r + 1}`, headers.length, headers.length).map((cell, c) =>
          string(cell, `${label} cell ${r + 1}/${c + 1}`, GUIDE_LIMITS.cells, false)));
      return { type: "table", headers, rows };
    }
    case "accordion": return { type: "accordion", items: pairItems(b.items, label, required) };
    case "timeline": return { type: "timeline", items: pairItems(b.items, label, required) };
    case "stepper": return { type: "stepper", items: pairItems(b.items, label, required) };
    case "video": {
      const src = string(b.src, `${label} video`, 2048, required);
      if (src && !isGuideVideoUrl(src, origin)) return fail(label, "select an approved local or catalogue MP4/WebM video");
      return { type: "video", src, title: short("title"), caption: body("caption") };
    }
    case "two-columns": return { type: "two-columns", left: body("left"), right: body("right") };
    case "image": return { type: "image", ...imageFields(b, label, required, origin) };
    case "gallery":
      return { type: "gallery", images: array(b.images, label, GUIDE_LIMITS.gallery, required ? 1 : 0).map((v, i) =>
        imageFields(v, `${label} photo ${i + 1}`, required, origin)) };
    case "link": return { type: "link", label: short("label"), href: safeLink(b.href, label, required) };
    case "metric": {
      const detail = optional(b.detail, `${label} detail`, GUIDE_LIMITS.body);
      return { type: "metric", value: short("value"), label: short("label"), ...(detail ? { detail } : {}) };
    }
    default: return fail(label, "unsupported block type");
  }
}

export function validateGuideDocument(input: unknown, origin: string): GuideDocument {
  const g = object(input, "Guide");
  if (g.status !== "draft" && g.status !== "published") return fail("Status", "expected draft or published");
  const publish = g.status === "published";
  const title = string(g.title, "Title", GUIDE_LIMITS.title);
  const slug = string(g.slug, "Slug", GUIDE_LIMITS.slug);
  if (!GUIDE_SLUG.test(slug)) return fail("Slug", "only lowercase letters, digits and single hyphens are allowed");
  const excerpt = string(g.excerpt, "Excerpt", GUIDE_LIMITS.excerpt, publish);
  const category = string(g.category, "Category", GUIDE_LIMITS.category, publish);
  const blocks = array(g.blocks, "Blocks", GUIDE_LIMITS.blocks, publish ? 1 : 0).map((b, i) => validatedBlock(b, i + 1, publish, origin));
  if (publish && !blocks.some(b => b.type !== "divider" && b.type !== "heading")) return fail("Blocks", "add meaningful body content");
  let cover: GuideDocument["cover"] = null;
  if (g.cover != null) {
    const { src, alt } = imageFields(g.cover, "Cover", publish, origin);
    if (src || alt) cover = { src, alt };
  }
  const sources = array(g.sources ?? [], "Sources", GUIDE_LIMITS.links).map((value, i) => {
    const o = object(value, `Source ${i + 1}`);
    return { label: string(o.label, `Source ${i + 1} label`, GUIDE_LIMITS.short, publish), href: safeLink(o.href, `Source ${i + 1}`, publish) };
  });
  const relatedSlugs = array(g.relatedSlugs ?? [], "Related slugs", GUIDE_LIMITS.related).map((value, i) => string(value, `Related slug ${i + 1}`, GUIDE_LIMITS.slug));
  if (relatedSlugs.some(item => !GUIDE_SLUG.test(item) || item === slug)) return fail("Related slugs", "use valid guide slugs other than this guide");
  const cleaned: GuideDocument = { title, slug, excerpt, category, status: g.status, blocks, cover, sources, relatedSlugs: [...new Set(relatedSlugs)] };
  if (guideMediaUrls(cleaned).length + guideVideoUrls(cleaned).length > GUIDE_LIMITS.uniqueMedia) return fail("Guide", "too many unique media references");
  if (new TextEncoder().encode(JSON.stringify(cleaned)).length > GUIDE_LIMITS.bytes) return fail("Guide", "document is too large");
  return cleaned;
}
export function guideMediaUrls(document: GuideDocument): string[] {
  const sources = [document.cover?.src, ...document.blocks.flatMap(block =>
    block.type === "image" ? [block.src] : block.type === "gallery" ? block.images.map(i => i.src) : [])];
  return [...new Set(sources.filter((src): src is string => Boolean(src) && !GUIDE_LOCAL_IMAGES.some(img => img.src === src)))];
}
export function guideVideoUrls(document: GuideDocument): string[] {
  return [...new Set(document.blocks.flatMap(block => block.type === "video" && block.src && !GUIDE_LOCAL_VIDEOS.includes(block.src) ? [block.src] : []))];
}
export function suggestedGuideSlug(title: string): string {
  return title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, GUIDE_LIMITS.slug).replace(/-+$/g, "");
}
