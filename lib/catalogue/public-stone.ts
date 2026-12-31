export const stoneIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function stonePath(id: string) { return "/catalogue/stone/" + id.toLowerCase(); }
export type PublicStone = {
  id: string;
  serial_number: string;
  name: string;
  description: string | null;
  image_url: string | null;
  photo_urls?: string[];
  updated_at: string | null;
  tags: { id: string; name: string; group: { name: string; icon: string } }[];
};

export function stoneDescription(stone: PublicStone) {
  const details = [...new Set(stone.tags.map(tag => tag.name))].join(", ");
  return [stone.description?.trim(), details && `Catalogue details: ${details}.`, `Stone reference ${stone.serial_number}. Contact Gaur Marble & Granite for availability and a quote.`].filter(Boolean).join(" ");
}
export function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
