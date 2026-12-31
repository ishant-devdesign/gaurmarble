export const MAX_QUOTE_ITEMS = 20;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const emailPattern = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;
export type RequestedItem = { id: string; quantity?: string; notes?: string };
export type QuoteItem = RequestedItem & { name: string; serial_number: string };
export type Inquiry = { requestId: string; name: string; email: string; phone: string; message: string; items: RequestedItem[] };
export class ValidationError extends Error {}
export function validateInquiry(body: unknown): Inquiry {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ValidationError("Invalid request");
  const b = body as Record<string, unknown>;
  function field(value: unknown, label: string, max: number, required = false) {
    if (value == null && !required) return "";
    if (typeof value !== "string") throw new ValidationError(`Invalid ${label}`);
    const s = value.trim();
    if ((required && !s) || s.length > max) throw new ValidationError(`${label} must be between ${required ? 1 : 0} and ${max} characters`);
    return s;
  }
  const requestId = field(b.requestId, "Request ID", 36, true);
  if (!uuid.test(requestId)) throw new ValidationError("Invalid request ID");
  const name = field(b.name, "Name", 120, true);
  if (/[\r\n]/.test(name)) throw new ValidationError("Invalid name");
  const email = field(b.email, "Email", 254, true).toLowerCase();
  if (!emailPattern.test(email)) throw new ValidationError("Enter a valid email address");
  const phone = field(b.phone, "Phone", 40);
  if (phone && !/^[+0-9() .-]{5,40}$/.test(phone)) throw new ValidationError("Enter a valid phone number");
  const message = field(b.message, "Message", 3000);
  const rawItems = b.items ?? [];
  if (!Array.isArray(rawItems) || rawItems.length > MAX_QUOTE_ITEMS) throw new ValidationError("Too many selected stones");
  const ids = new Set<string>();
  const items = rawItems.map((item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new ValidationError("Invalid stone");
    const row = item as Record<string, unknown>;
    const id = field(row.id, "Stone ID", 36, true).toLowerCase();
    if (!uuid.test(id) || ids.has(id)) throw new ValidationError("Invalid or duplicate stone");
    ids.add(id);
    return { id, quantity: field(row.quantity, "Quantity or size", 120), notes: field(row.notes, "Stone notes", 300) };
  });
  if (!message && !items.length) throw new ValidationError("Please add a message or select a stone");
  if (b.website) throw new ValidationError("Invalid request");
  return { requestId, name, email, phone, message, items };
}
export function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]!);
}
export function quoteText(items: QuoteItem[]) {
  return items.map((item, i) => `${i + 1}. ${item.name} (#${item.serial_number})${item.quantity ? ` — Quantity/size: ${item.quantity}` : ""}${item.notes ? ` — Notes: ${item.notes}` : ""}`).join("\n");
}
