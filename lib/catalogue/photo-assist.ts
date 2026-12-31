/** Lightweight local visual retrieval. This estimates appearance; it is not geological identification. */
export type CatalogueTag = { id: string; name: string; group: { name: string } };
export type TagGroup = { id: string; name: string; tags: { id: string; name: string }[] };
export type CatalogueReference = { id: string; name: string; serial_number?: string; image_url: string | null; tags: CatalogueTag[] };
export type PhotoDescriptor = { histogram: number[]; values: number[]; edge: number; horizontalEdge: number; verticalEdge: number; contrast: number; lightness: number; color: string };
export type PhotoSource = File | string;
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
  let edges = 0, edgeCount = 0, horizontalEdges = 0, horizontalCount = 0, verticalEdges = 0, verticalCount = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    if (x > 0) { const change = Math.abs(luma[i] - luma[i - 1]); edges += change; edgeCount++; horizontalEdges += change; horizontalCount++; }
    if (y > 0) { const change = Math.abs(luma[i] - luma[i - width]); edges += change; edgeCount++; verticalEdges += change; verticalCount++; }
  }
  const dominant = histogram.indexOf(Math.max(...histogram));
  return {
    histogram: histogram.map(n => n / count),
    values: values.map(n => n / count),
    edge: edgeCount ? edges / edgeCount : 0,
    horizontalEdge: horizontalCount ? horizontalEdges / horizontalCount : 0,
    verticalEdge: verticalCount ? verticalEdges / verticalCount : 0,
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

/** Existing entry photos must use the site's exact public catalogue storage bucket. */
export function approvedStoredPhotoUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.origin === IMAGE_ORIGIN && !url.username && !url.password && !url.search && !url.hash &&
      url.pathname.startsWith("/storage/v1/object/public/catalogue-images/") &&
      url.pathname.length > "/storage/v1/object/public/catalogue-images/".length
      ? url.href : null;
  } catch { return null; }
}

export function choosePhotoSource(localPhoto: File | null, existingPhotoUrl?: string | null): PhotoSource | null {
  return localPhoto ?? approvedStoredPhotoUrl(existingPhotoUrl);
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

async function fetchPhotoBlob(url: string, signal: AbortSignal) {
  abortIfNeeded(signal);
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
  });
  const size = Number(response.headers.get("content-length"));
  if (!response.ok || !response.headers.get("content-type")?.startsWith("image/") || size > 5 * 1024 * 1024)
    throw new Error("Photo could not be read from catalogue storage.");
  const blob = await response.blob();
  if (blob.size > 5 * 1024 * 1024) throw new Error("Stored photo exceeds the local analysis limit.");
  return blob;
}

/** The freshly selected File is always preferred by the caller. The existing
 * published image is fetched read-only from the one approved catalogue bucket. */
export async function describePhotoSource(source: PhotoSource, signal: AbortSignal) {
  if (typeof source !== "string") return decodePhoto(source, signal);
  const approved = approvedStoredPhotoUrl(source);
  if (!approved) throw new Error("This stored image is not from approved catalogue storage. Choose a local stone photo instead.");
  return decodePhoto(await fetchPhotoBlob(approved, signal), signal);
}

export function groupKind(groupName: string): "color" | "material" | "pattern" | "finish" | "application" | null {
  const name = groupName.trim().toLowerCase();
  if (/\b(material|stone type|marble type|granite type)\b|^type$|^stone$/.test(name)) return "material";
  if (/\b(colou?rs?|shades?|tones?)\b/.test(name)) return "color";
  if (/\b(applications?|usage|uses?|intended use|where used)\b/.test(name)) return "application";
  if (/vein|pattern|texture/.test(name)) return "pattern";
  if (/finish|surface/.test(name)) return "finish";
  return null;
}

/** Map visual shade families to actual catalogue labels. Prefer exact labels, then
 * the nearest existing family names. A secondary colour is suggested only if it
 * covers a substantial part of the image, not a few stray pixels. */
export function colorTagIds(descriptor: PhotoDescriptor, groups: TagGroup[]) {
  const tags = groups.filter(g => groupKind(g.name) === "color").flatMap(g => g.tags);
  const normalize = (name: string) => name.toLowerCase().trim().replace(/\s+/g," ");
  const exact: Record<string,string[]> = { Grey:["grey","gray"], Beige:["beige","cream"], Brown:["brown"], White:["white"], Black:["black"], Red:["red"], Yellow:["yellow","gold"], Green:["green"], Blue:["blue"], Purple:["purple","violet"] };
  const families: Record<string,RegExp> = { Grey:/\b(gr[ae]y|silver)\b/, Beige:/\b(beige|cream|sand|tan|camel brown|light brown|ivory)\b/, Brown:/\b(brown|tan|camel)\b/, White:/\b(white|ivory)\b/, Black:/\bblack\b/, Red:/\b(red|rust|burgundy)\b/, Yellow:/\b(yellow|gold|golden)\b/, Green:/\bgreen\b/, Blue:/\bblue\b/, Purple:/\b(purple|violet)\b/ };
  const palette = COLORS.map((color,i)=>({color,share:descriptor.histogram[i]??0})).sort((a,b)=>b.share-a.share).filter((shade,index)=>index===0||shade.share>=.22).slice(0,2);
  const ids = palette.flatMap(({color})=>{
    const matched=tags.filter(tag=>exact[color].includes(normalize(tag.name)));
    if(matched.length)return matched.map(tag=>tag.id);
    const family=tags.filter(tag=>families[color].test(normalize(tag.name)));
    return family.slice(0,2).map(tag=>tag.id);
  });
  return [...new Set(ids)];
}

export function candidateTags(reference: CatalogueReference, groups: TagGroup[]) {
  const tags = new Set(reference.tags.map(t => t.id));
  // Only offer catalogue-backed appearance/material labels; no inferred usage,
  // dimensions, geological origins, thickness, availability or performance.
  return groups.filter(g => ["color","material","pattern"].includes(groupKind(g.name) ?? "")).flatMap(g =>
    g.tags.filter(t => tags.has(t.id)).map(t => ({ ...t, group: g.name })),
  );
}

export type VisualTagSuggestion = { id: string; name: string; group: string; reason: string };
/** Suggestions are derived only from actual pixels plus existing taxonomy.
 * Candidate reference materials are never copied into this list. */
export function suggestVisualTags(descriptor: PhotoDescriptor, groups: TagGroup[]): VisualTagSuggestion[] {
  const ids = new Set(colorTagIds(descriptor, groups));
  const suggestions: VisualTagSuggestion[] = [];
  const appearance = visualAppearance(descriptor);
  for (const group of groups) {
    const kind = groupKind(group.name);
    for (const tag of group.tags) {
      if (ids.has(tag.id) && kind === "color") {
        suggestions.push({ ...tag, group: group.name, reason: "Closest available catalogue shade to the colours in this photo" });
      } else if (kind === "pattern") {
        const label = tag.name.trim().toLowerCase();
        const linear = appearance.pattern.includes("linear pattern") && /^(linear|linear pattern|striped|stripe|stripes|directional)$/.test(label);
        const even = descriptor.edge < .025 && descriptor.contrast < .065 && /^(uniform|solid|plain|even pattern)$/.test(label);
        if (linear || even) suggestions.push({ ...tag, group: group.name, reason: linear ? "Mainly directional tonal transitions in this photo" : "Relatively even colour and lightness in this photo" });
      }
    }
  }
  return [...new Map(suggestions.map(suggestion => [suggestion.id, suggestion])).values()];
}

export function suggestedTitle(descriptor: PhotoDescriptor) { return descriptor.color + " stone"; }

/** Convert measured pixel signals into cautious, visibly grounded editorial language. */
export function visualAppearance(descriptor: PhotoDescriptor) {
  const ordered = COLORS.map((color, i) => ({ color, share: descriptor.histogram[i] })).sort((a,b) => b.share-a.share);
  const first = ordered[0], second = ordered[1];
  const color = second && second.share >= 0.21
    ? `${first.color.toLowerCase()} and ${second.color.toLowerCase()} tones`
    : `${first.color.toLowerCase()} tones`;
  const contrast = descriptor.contrast < .065 ? "relatively even colour and lightness"
    : descriptor.contrast < .18 ? "gentle tonal variation" : "pronounced light-and-dark contrast";
  const texture = descriptor.edge < .025 ? "a visually quiet surface"
    : descriptor.edge < .075 ? "subtle surface detail" : "distinct tonal texture";
  // Directionality is an appearance measurement, not a claim about real veins.
  const strong = Math.max(descriptor.horizontalEdge, descriptor.verticalEdge);
  const weak = Math.min(descriptor.horizontalEdge, descriptor.verticalEdge);
  const pattern = strong > .045 && strong > weak * 2.2
    ? "The visible tonal transitions follow a mainly linear pattern."
    : descriptor.edge > .075 && descriptor.contrast > .12
      ? "The photographed surface shows varied, contrasting detail."
      : "";
  return { color, contrast, texture, pattern };
}

function words(values:string[]) {
  const items=[...new Set(values.map(value=>value.trim().toLowerCase()).filter(Boolean))];
  return items.length>2?`${items.slice(0,-1).join(", ")} and ${items.at(-1)}`:items.join(" and ");
}
function sentence(value:string) { return value.trim().replace(/[.!?]+$/, "")+"."; }
function capitalize(value:string) { return value.charAt(0).toUpperCase()+value.slice(1); }
function normalizedWords(value:string) {return value.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
function nameIncludes(title:string,value:string) {
  const label=normalizedWords(value);
  return !!label&&(" "+normalizedWords(title)+" ").includes(" "+label+" ");
}
function descriptionStyle(value:string, variant:number, count:number) {
  let hash=2166136261;
  for(const char of value) hash=Math.imul(hash^char.charCodeAt(0),16777619);
  const offset=(hash>>>0)%count;
  return ((offset+Math.trunc(Number.isFinite(variant)?variant:0))%count+count)%count;
}

// Do not treat poorly exposed photos or weak, ambiguous signals as facts.
// A selected pattern overrides the pixel estimate; no mineralogy is inferred.
function usefulVisualDetail(visual:PhotoDescriptor|undefined, pattern:string, index:number) {
  if(pattern) return index%2? `Its ${pattern} pattern is a defining visual feature.`:`The ${pattern} pattern gives the surface a clear visual identity.`;
  if(!visual||visual.lightness<.18||visual.lightness>.88)return "";
  const strong=Math.max(visual.horizontalEdge,visual.verticalEdge), weak=Math.min(visual.horizontalEdge,visual.verticalEdge);
  const contrast=visual.contrast>=.18;
  if(strong>.045&&strong>weak*2.2) {
    return contrast
      ? (index%2?"Linear tonal patterns create pronounced light-and-dark contrast.":"Pronounced light-and-dark contrast follows linear tonal patterns.")
      : "Directional bands of colour create a linear pattern.";
  }
  if(visual.edge>.075&&visual.contrast>.12) return index%2?"Contrasting markings vary across the surface, giving it a more animated appearance.":"Distinct markings and tonal contrasts create a patterned surface.";
  if(contrast)return "Lighter and darker areas create pronounced light-and-dark contrast.";
  if(visual.edge<.017&&visual.contrast<.045)return index%2?"The overall appearance is notably even.":"A relatively uniform surface keeps the visual character understated.";
  // Modest edge/contrast measurements are often lighting or camera artefacts;
  // omit instead of adding the same generic filler to every stone.
  return "";
}

export function selectedMaterialNames(selectedIds:string[],groups:TagGroup[]) {
  const selected=new Set(selectedIds);
  return groups.filter(group=>groupKind(group.name)==="material").flatMap(group=>group.tags.filter(tag=>selected.has(tag.id)).map(tag=>tag.name));
}

// Name words are only a consistency signal, never a material identification.
export function materialConflict(title: string, selectedIds: string[], groups: TagGroup[]) {
  const tags=groups.filter(group=>groupKind(group.name)==="material").flatMap(group=>group.tags);
  const chosen=tags.filter(tag=>selectedIds.includes(tag.id));
  const normalized=title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const named=tags.filter(tag=>{
    const term=tag.name.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    return term && (" "+normalized+" ").includes(" "+term+" ");
  });
  return chosen.length>1 || (named.length===1 && chosen.length===1 && named[0].id!==chosen[0].id);
}

export function descriptionVariant(title: string, selectedIds: string[], groups: TagGroup[], variant: number, visual?: PhotoDescriptor, otherApplications:string[] = []) {
  const name=title.trim(); if(!name)return "";
  const selected=new Set(selectedIds);
  const values=(kind:ReturnType<typeof groupKind>)=>groups.filter(group=>groupKind(group.name)===kind).flatMap(group=>group.tags.filter(tag=>selected.has(tag.id)).map(tag=>tag.name));
  const material=materialConflict(name,selectedIds,groups)?"":words(values("material"));
  const color=words(values("color")),finish=words(values("finish")),pattern=words(values("pattern"));
  const uses=words([...values("application"),...otherApplications.map(value=>value.replace(/[.!?]+$/,""))]);
  const shares=[...(visual?.histogram??[])].sort((a,b)=>b-a);
  const reliablePhoto=visual&&visual.lightness>=.18&&visual.lightness<=.88&&(shares[0]>=.36||(shares[0]+shares[1])>=.65);
  const tones=color?`${color} tones`:reliablePhoto?visualAppearance(visual).color:"";
  const materialNamed=material&&nameIncludes(name,material);
  const materialLabel=material&&!materialNamed?`${material} stone`:"";
  const noun=materialLabel||"stone";
  const article=/^[aeiou]/i.test(noun)?"an":"a";
  const finishText=finish?`a ${finish} finish`:"";
  const style=descriptionStyle([name,material,tones,finish,pattern,uses].join("|"),variant,6);
  const details=[tones,finishText].filter(Boolean).join(" and ");
  const appositive=materialLabel?`, ${article} ${materialLabel},`:"";
  const lines:string[]=[];
  // Distinct editorial openings, chosen stably per stone and cycled on
  // regeneration. Name/material are never restated when the name includes it.
  if(!details) lines.push(materialLabel?`${name} is ${article} ${materialLabel} in our collection.`:`${name} is part of our stone collection.`);
  else if(style===0&&materialLabel) lines.push(`${name} is ${article} ${materialLabel} with ${details}.`);
  else if(style===1&&tones) lines.push(`${capitalize(tones)} define ${name}${materialLabel?`, ${article} ${materialLabel}`:""}${finishText?`, with ${finishText}`:""}.`);
  else if(style===2&&tones&&finishText) lines.push(`${name}${appositive} pairs ${tones} with ${finishText}.`);
  else if(style===3&&finishText&&tones) lines.push(`The ${finish} finish of ${name}${appositive} complements its ${tones}.`);
  else if(style===4&&tones) lines.push(`${name}${appositive} has a palette of ${tones}${finishText?`, finished with ${finishText}`:""}.`);
  else if(style===5) lines.push(`${name}${appositive} features ${details}.`);
  else if(materialLabel) lines.push(`${name}${appositive} features ${details}.`);
  else lines.push(style%2?`${capitalize(details)} ${tones?"characterise":"characterises"} ${name}.`:`${name} features ${details}.`);
  const visualDetail=usefulVisualDetail(visual,pattern,style);
  if(visualDetail)lines.push(visualDetail);
  if(uses){
    // Applications are selected or typed by the administrator, never guessed
    // from the image, a similar reference, trade name or material class.
    const useText=style%3===0?`Intended project uses include ${uses}.`
      :style%3===1?`This selection is intended for projects involving ${uses}.`
      :`For projects involving ${uses}, this is a selection to discuss with the stone supplier.`;
    if(style===1||style===4)lines.splice(1,0,useText); else lines.push(useText);
  }
  return lines.join(" ");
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

export async function analysePhoto(source: PhotoSource, signal: AbortSignal, excludeEntryId?: string, originalImageUrl?: string | null): Promise<PhotoAnalysis> {
  // Fresh files are decoded in memory; stored images use a read-only approved GET. Never POST/upload.
  const descriptor = await describePhotoSource(source, signal);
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
    const selfUrl = approvedStoredPhotoUrl(originalImageUrl ?? (typeof source === "string" ? source : null));
    if (excludeEntryId || selfUrl) {
      const before = references.length;
      references = references.filter(reference => (!excludeEntryId || reference.id !== excludeEntryId) && (!selfUrl || approvedStoredPhotoUrl(reference.image_url) !== selfUrl));
      total = Math.max(0, total - (before - references.length));
    }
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
        const blob = await fetchPhotoBlob(url, signal);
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


export type GuideQuestion = {
  id: string; label: string; detail: string; kind: "name" | "tag" | "application"; groupName?: string;
  choices: { id: string; label: string }[]; placeholder: string;
};
export type GuideAnswer = { mode: "tag"; id: string } | { mode:"tags"; ids:string[] } | { mode: "other"; text: string } | { mode: "skip" };
export type GuidedDraft = { title: string; description: string; tagIds: string[]; removeTagIds?: string[]; confirmedApplications?:string[]; reviewedReferenceKey?:string };

const clean = (value: string, max: number) => value.trim().replace(/\s+/g," ").slice(0,max);

export function buildPhotoGuideQuestions(title: string, selectedTagIds: string[], groups: TagGroup[], visual?: PhotoDescriptor, reviewMaterial=false): GuideQuestion[] {
  const questions: GuideQuestion[] = [];
  const generic = !title.trim() || (visual && title.trim().toLowerCase() === suggestedTitle(visual).toLowerCase()) ||
    /^(black|white|gray|grey|beige|brown|red|yellow|green|blue|purple) stone$/i.test(title.trim());
  if (generic) questions.push({
    id:"trade-name", label:"Do you know this stone’s actual trade name?", detail:"Use a verified name if known. Otherwise keep a simple visual title; resemblance alone cannot establish identity.",
    kind:"name", choices:[], placeholder:"Known stone or trade name",
  });
  const selected = new Set(selectedTagIds);
  const relevant = [
    { kind:"material", label:"What type of stone is this?", detail:"Choose the actual known stone type, not one guessed from its appearance." },
    { kind:"color", label:"Which colour best describes this stone?", detail:"Confirm the catalogue colour from the real stone or its known specifications." },
    { kind:"finish", label:"What is the confirmed finish?", detail:"Only answer if you know the actual finish. A photo cannot reliably tell us." },
    { kind:"thickness", label:"Do you know the stone’s thickness?", detail:"Use the actual measurement if verified, or skip and enter it during classification." },
  ];
  for (const question of relevant) {
    if (questions.length >= 4) break;
    const group = groups.find(g => question.kind === "thickness" ? /thickness/i.test(g.name) : groupKind(g.name) === question.kind);
    if (!group) continue;
    const existing=group.tags.filter(tag=>selected.has(tag.id));
    const checkMaterial=question.kind==="material" && (reviewMaterial || materialConflict(title,selectedTagIds,groups));
    if (existing.length && !checkMaterial) continue;
    questions.push({ id:group.id, label:checkMaterial&&existing.length?"Confirm or change the stone type":question.label, detail:checkMaterial&&existing.length?`Currently selected: ${existing.map(tag=>tag.name).join(", ")}. Check this against the actual stone and its name. Choose the correct type below.`:question.detail, kind:"tag", groupName:group.name,
      choices:group.tags.map(tag=>({id:tag.id,label:tag.name})),placeholder:`Other verified ${group.name.toLowerCase()}` });
  }
  const application=groups.find(group=>groupKind(group.name)==="application");
  if(questions.length<4&&!application?.tags.some(tag=>selected.has(tag.id)))questions.push({
    id:application?.id??"confirmed-application", kind:"application", groupName:application?.name,
    label:"Where is this stone intended to be used?",
    detail:"Select the actual applications you know from the stone or supplier. Choose more than one, enter another confirmed use, or skip. A photo cannot establish installation suitability.",
    choices:application?.tags.map(tag=>({id:tag.id,label:tag.name}))??[],
    placeholder:"e.g. interior wall cladding, confirmed for this stone",
  });
  return questions;
}

export function buildGuidedDraft(input: {
  title: string; selectedTagIds: string[]; groups: TagGroup[]; visual?: PhotoDescriptor;
  questions: GuideQuestion[]; answers: Record<string,GuideAnswer>; note?: string; variant?: number; previousApplications?:string[];
}): GuidedDraft {
  const startTitle=clean(input.title,120);
  let title = startTitle;
  const selected = new Set(input.selectedTagIds);
  const added = new Set<string>();
  const removed = new Set<string>();
  const userDetails: string[] = [];
  let otherApplications=(input.previousApplications??[]).map(value=>clean(value,180)).filter(Boolean).slice(0,4);
  let applicationAnswered=false;
  for (const question of input.questions) {
    const answer = input.answers[question.id];
    if (!answer || answer.mode === "skip") continue;
    if (question.kind === "name" && answer.mode === "other") {
      const value=clean(answer.text,120);
      if (value) title=value;
    } else if(question.kind==="application") {
      if(answer.mode==="other"){
        const detail=clean(answer.text,180);
        if(detail){otherApplications=[detail];applicationAnswered=true;}
      } else if(answer.mode==="tag"||answer.mode==="tags"){
        const group=input.groups.find(group=>group.id===question.id&&groupKind(group.name)==="application");
        const ids=answer.mode==="tag"?[answer.id]:answer.ids;
        for(const id of ids){
          if(group?.tags.some(tag=>tag.id===id)&&question.choices.some(choice=>choice.id===id)){
            otherApplications=[];applicationAnswered=true;
            if(!selected.has(id))added.add(id);
            selected.add(id);
          }
        }
      }
    } else if (answer.mode === "tag") {
      const group=input.groups.find(group=>group.id===question.id);
      if (group?.tags.some(tag=>tag.id===answer.id) && question.choices.some(choice=>choice.id===answer.id)) {
        if (groupKind(group.name)==="material") {
          for (const tag of group.tags) if(tag.id!==answer.id && selected.delete(tag.id)) removed.add(tag.id);
        }
        if (!selected.has(answer.id)) added.add(answer.id);
        selected.add(answer.id);
        if (/thickness/i.test(group.name)) { const known=group.tags.find(tag=>tag.id===answer.id); if(known)userDetails.push(`The confirmed thickness is ${known.name}`); }
      }
    } else if (answer.mode === "other" && question.groupName) {
      const detail=clean(answer.text,180);
      if(detail && groupKind(question.groupName)==="material"){
        const group=input.groups.find(group=>group.id===question.id);
        const match=group?.tags.find(tag=>tag.name.toLowerCase()===detail.toLowerCase());
        for (const tag of group?.tags??[]) if(tag.id!==match?.id&&selected.delete(tag.id)) removed.add(tag.id);
        if(match){ if(!selected.has(match.id))added.add(match.id);selected.add(match.id);continue; }
      }
      if(detail)userDetails.push(question.groupName.match(/finish|surface/i)?`The finish is ${detail}`:question.groupName.match(/colou?r/i)?`The colour is ${detail}`:question.groupName.match(/thickness/i)?`The thickness is ${detail}`:question.groupName.match(/type|material/i)?`The stone type is ${detail}`:detail);
    }
  }
  if (!title && input.visual) title=suggestedTitle(input.visual);
  if (!title) return {title:"",description:"",tagIds:[...added]};
  if(title!==startTitle&&!applicationAnswered)otherApplications=[];
  let description=descriptionVariant(title,[...selected],input.groups,input.variant??0,input.visual,otherApplications);
  if (userDetails.length) description += " " + userDetails.map(sentence).join(" ");
  const note=clean(input.note??"",400);
  if(note) description += " " + note;
  return {title,description,tagIds:[...added],...(removed.size?{removeTagIds:[...removed]}:{}),...(otherApplications.length||applicationAnswered||input.previousApplications?.length?{confirmedApplications:otherApplications}:{})};
}
