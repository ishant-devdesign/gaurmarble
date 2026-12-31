/** Lightweight local visual retrieval. This estimates appearance; it is not geological identification. */
export type CatalogueTag = { id: string; name: string; group: { name: string } };
export type TagGroup = { id: string; name: string; tags: { id: string; name: string }[] };
export type CatalogueReference = { id: string; name: string; serial_number?: string; image_url: string | null; tags: CatalogueTag[] };
export type PhotoDescriptor = { histogram: number[]; values: number[]; edge: number; contrast: number; lightness: number; color: string };
export type VisualMatch = { reference: CatalogueReference; score: number };
export type PhotoAnalysis = { descriptor: PhotoDescriptor; groups: TagGroup[]; matches: VisualMatch[]; total: number; compared: number; warnings: string[] };

const COLORS = ["Black", "White", "Grey", "Beige", "Brown", "Red", "Yellow", "Green", "Blue", "Purple"] as const;
const IMAGE_ORIGIN = "https://afbsvfbbbllhvtskrpus.supabase.co";
const SIZE = 48;
const MAX_REFERENCES = 24;

function colorIndex(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  const light = (max + min) / 2;
  if (light < 38) return 0;
  if (sat < 0.12) return light > 203 ? 1 : 2;
  if (light > 205 && sat < 0.26) return 1;
  let hue = 0;
  const d = max - min;
  if (d) {
    if (max === r) hue = 60 * (((g - b) / d + 6) % 6);
    else if (max === g) hue = 60 * ((b - r) / d + 2);
    else hue = 60 * ((r - g) / d + 4);
  }
  if (hue < 15 || hue >= 345) return sat < 0.3 ? 4 : 5;
  if (hue < 65) {
    if (light > 135 && sat < 0.55) return 3;
    if (hue < 45 && light < 155) return 4;
    return 6;
  }
  if (hue < 165) return 7;
  if (hue < 255) return 8;
  return 9;
}

export function describePixels(data: Uint8ClampedArray, width: number, height: number): PhotoDescriptor {
  if (!width || !height || data.length !== width * height * 4) throw new Error("Invalid image pixels");
  const histogram = COLORS.map(() => 0);
  const values = Array.from({ length: 8 }, () => 0);
  const luma = new Float32Array(width * height);
  let sum = 0, squares = 0, count = 0;
  for (let i = 0; i < luma.length; i++) {
    const k = i * 4;
    const a = data[k + 3] / 255;
    // Transparent areas composite on neutral grey; actual stone photos are opaque.
    const r = data[k] * a + 128 * (1 - a), g = data[k+1] * a + 128 * (1-a), b = data[k+2] * a + 128 * (1-a);
    const l = (0.2126*r + 0.7152*g + 0.0722*b) / 255;
    luma[i] = l;
    histogram[colorIndex(r,g,b)]++;
    values[Math.min(7, Math.floor(l * 8))]++;
    sum += l;
    squares += l*l;
    count++;
  }
  let edges = 0, edgeCount = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    if (x > 0) { edges += Math.abs(luma[i] - luma[i - 1]); edgeCount++; }
    if (y > 0) { edges += Math.abs(luma[i] - luma[i - width]); edgeCount++; }
  }
  const dominant = histogram.indexOf(Math.max(...histogram));
  return {
    histogram: histogram.map(n => n / count),
    values: values.map(n => n / count),
    edge: edgeCount ? edges / edgeCount : 0,
    contrast: Math.sqrt(Math.max(0, squares / count - (sum / count) ** 2)),
    lightness: sum / count,
    color: COLORS[dominant],
  };
}

function histogramDistance(a: number[], b: number[]) {
  return a.reduce((total, x, i) => total + Math.abs(x - b[i]), 0) / 2;
}

export function visualSimilarity(a: PhotoDescriptor, b: PhotoDescriptor) {
  const distance = 0.45 * histogramDistance(a.histogram,b.histogram)
    + 0.30 * histogramDistance(a.values,b.values)
    + 0.10 * Math.abs(a.lightness - b.lightness)
    + 0.10 * Math.min(1, Math.abs(a.edge - b.edge) * 4)
    + 0.05 * Math.min(1, Math.abs(a.contrast - b.contrast) * 3);
  return Math.max(0, Math.min(1, 1-distance));
}

export function approvedReferenceUrl(value: string | null, origin: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, origin);
    if (url.username || url.password || url.hash) return null;
    // Only published images from the application's approved Supabase public storage.
    if (url.origin === IMAGE_ORIGIN && url.pathname.startsWith("/storage/v1/object/public/")) return url.href;
    if (url.origin === origin && /^\/(?:images|catalogue)\/[\w./-]+\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) return url.href;
  } catch { /* invalid URL */ }
  return null;
}

function abortIfNeeded(signal: AbortSignal) { signal.throwIfAborted(); }

export async function decodePhoto(blob: Blob, signal: AbortSignal): Promise<PhotoDescriptor> {
  abortIfNeeded(signal);
  let image: ImageBitmap | HTMLImageElement | undefined;
  let objectUrl: string | undefined;
  try {
    if (typeof createImageBitmap === "function") {
      try { image = await createImageBitmap(blob, { resizeWidth: 96, resizeHeight: 96, resizeQuality: "high" }); }
      catch { /* fallback for unsupported decoder options */ }
    }
    if (!image) {
      objectUrl = URL.createObjectURL(blob);
      const element = new Image();
      element.src = objectUrl;
      await element.decode();
      image = element;
    }
    abortIfNeeded(signal);
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Image analysis is unavailable.");
    context.fillStyle = "#808080";
    context.fillRect(0, 0, SIZE, SIZE);
    context.drawImage(image, 0, 0, SIZE, SIZE);
    const pixels = context.getImageData(0,0,SIZE,SIZE);
    return describePixels(pixels.data, SIZE, SIZE);
  } finally {
    if (image && "close" in image) image.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export function groupKind(groupName: string): "color" | "material" | "pattern" | "finish" | null {
  const name = groupName.trim().toLowerCase();
  if (/colou?r|shade|tone/.test(name)) return "color";
  if (/material|stone type|marble type|granite type|^type$|^stone$/.test(name)) return "material";
  if (/vein|pattern|texture/.test(name)) return "pattern";
  if (/finish|surface/.test(name)) return "finish";
  return null;
}

export function colorTagIds(descriptor: PhotoDescriptor, groups: TagGroup[]) {
  const aliases: Record<string,string[]> = { Grey: ["grey","gray"], Beige: ["beige","cream"], Brown: ["brown"], White: ["white"], Black: ["black"], Red: ["red"], Yellow: ["yellow","gold"], Green: ["green"], Blue: ["blue"], Purple: ["purple","violet"] };
  return groups.filter(g => groupKind(g.name) === "color").flatMap(g => g.tags.filter(tag => aliases[descriptor.color]?.some(alias => tag.name.toLowerCase().trim() === alias))).map(t => t.id);
}

export function candidateTags(reference: CatalogueReference, groups: TagGroup[]) {
  const tags = new Set(reference.tags.map(t => t.id));
  // Only offer catalogue-backed appearance/material labels; no inferred usage,
  // dimensions, geological origins, thickness, availability or performance.
  return groups.filter(g => ["color","material","pattern"].includes(groupKind(g.name) ?? "")).flatMap(g =>
    g.tags.filter(t => tags.has(t.id)).map(t => ({ ...t, group: g.name })),
  );
}

export function suggestedTitle(descriptor: PhotoDescriptor) { return descriptor.color + " stone"; }

export function descriptionVariant(title: string, selectedIds: string[], groups: TagGroup[], variant: number) {
  const confirmedTitle = title.trim();
  if (!confirmedTitle) return "";
  const selected = new Set(selectedIds);
  const attributes = groups.filter(g => groupKind(g.name) !== null).flatMap(g => {
    const names = g.tags.filter(t => selected.has(t.id)).map(t => t.name.trim()).filter(Boolean);
    return names.length ? [g.name.trim() + ": " + names.join(", ")] : [];
  });
  const texts = [
    `${confirmedTitle} is featured in the Gaur Marble & Granite stone catalogue.`,
    `Discover ${confirmedTitle} in our stone collection.`,
    `Explore the catalogue entry for ${confirmedTitle}.`,
  ];
  const index = ((variant % texts.length) + texts.length) % texts.length;
  return texts[index] + (attributes.length ? " Catalogue attributes: " + attributes.join("; ") + "." : "");
}

function validGroups(value: unknown): TagGroup[] {
  if (!Array.isArray(value)) return [];
  return value.filter(g => g && typeof g.id === "string" && typeof g.name === "string" && Array.isArray(g.tags)).map(g => ({
    id: g.id, name: g.name, tags: g.tags.filter((t: { id?: unknown; name?: unknown }) => t && typeof t.id === "string" && typeof t.name === "string"),
  }));
}

export async function loadAssistTags(signal: AbortSignal): Promise<TagGroup[]> {
  const response = await fetch("/api/tags/list", { signal, cache: "no-store", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error("Catalogue tags could not be loaded.");
  return validGroups((await response.json()).groups);
}

export async function analysePhoto(photo: File, signal: AbortSignal): Promise<PhotoAnalysis> {
  // The only new image bytes are decoded from this File in memory. Never POST/upload.
  const descriptor = await decodePhoto(photo, signal);
  const warnings: string[] = [];
  let groups: TagGroup[] = [], references: CatalogueReference[] = [], total = 0;
  const requests = await Promise.allSettled([
    loadAssistTags(signal),
    fetch(`/api/catalogue/list?limit=${MAX_REFERENCES}&offset=0`, { signal, cache: "no-store", referrerPolicy: "no-referrer" }).then(async response => {
      if (!response.ok) throw new Error("Reference catalogue could not be loaded.");
      return response.json();
    }),
  ]);
  abortIfNeeded(signal);
  if (requests[0].status === "fulfilled") groups = requests[0].value;
  else warnings.push("Existing tags are unavailable; you can still use the colour suggestion.");
  if (requests[1].status === "fulfilled") {
    const payload = requests[1].value;
    references = (Array.isArray(payload.entries) ? payload.entries : []).filter((entry: CatalogueReference) => entry && typeof entry.id === "string" && typeof entry.name === "string" && Array.isArray(entry.tags)).slice(0,MAX_REFERENCES);
    total = Number.isSafeInteger(payload.total) ? payload.total : references.length;
  } else warnings.push("The catalogue is unavailable; only the local colour estimate is shown.");
  const matches: VisualMatch[] = [];
  let compared = 0;
  let cursor = 0;
  // Four concurrent small, bounded reference decodes; no model download or GPU requirement.
  async function compare() {
    while (cursor < references.length) {
      abortIfNeeded(signal);
      const reference = references[cursor++];
      const url = approvedReferenceUrl(reference.image_url, window.location.origin);
      if (!url) continue;
      try {
        const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" });
        if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) continue;
        const size = Number(response.headers.get("content-length"));
        if (size > 5 * 1024 * 1024) continue;
        const blob = await response.blob();
        if (blob.size > 5 * 1024 * 1024) continue;
        const referenceDescriptor = await decodePhoto(blob, signal);
        compared++;
        const score = visualSimilarity(descriptor, referenceDescriptor);
        if (score >= 0.60) matches.push({ reference, score });
      } catch { abortIfNeeded(signal); /* unavailable reference is skipped */ }
    }
  }
  await Promise.all(Array.from({length: Math.min(4,references.length)}, compare));
  abortIfNeeded(signal);
  if (references.length > compared) warnings.push(`${compared} of ${references.length} reference images were readable; unavailable ones were skipped.`);
  matches.sort((a,b) => b.score - a.score);
  return { descriptor, groups, matches: matches.slice(0,3), total, compared, warnings };
}
