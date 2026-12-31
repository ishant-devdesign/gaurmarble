export type InboxView = "inbox" | "unread" | "archived" | "bin";
export type InboxAction = "mark-read" | "mark-unread" | "archive" | "unarchive" | "delete" | "restore" | "permanent-delete";
export type InboxRecord = { id: string; status: string; deleted_at?: string | null };
export const inboxViews: InboxView[] = ["inbox","unread","archived","bin"];
export function matchesView(message: InboxRecord, view: InboxView) {
  if (view === "bin") return message.deleted_at != null;
  if (message.deleted_at != null) return false;
  if (view === "archived") return message.status === "archived";
  if (view === "unread") return message.status === "new";
  return message.status !== "archived";
}
export function eligible(message: InboxRecord, action: InboxAction) {
  if (action === "restore" || action === "permanent-delete") return message.deleted_at != null;
  if (message.deleted_at != null) return false;
  if (action === "unarchive") return message.status === "archived";
  if (action === "mark-read") return message.status === "new";
  if (action === "mark-unread") return message.status === "read";
  if (action === "archive") return message.status !== "archived";
  return action === "delete";
}
export function mergeRows<T extends InboxRecord>(old: T[], added: T[]) {
  const map = new Map(old.map(row => [row.id,row]));
  for (const row of added) map.set(row.id,row);
  return [...map.values()];
}
export function validateMessageIds(value: unknown): string[] | null {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!Array.isArray(value) || !value.length || value.length > 100 || value.some(id => typeof id !== "string" || !uuid.test(id))) return null;
  return [...new Set(value as string[])];
}
export function actionLabel(action: InboxAction) {
  return {"mark-read":"Mark as read","mark-unread":"Mark as unread",archive:"Archive",unarchive:"Move to inbox",delete:"Move to bin",restore:"Restore","permanent-delete":"Delete permanently"}[action];
}
export function providerForHost(host?: string | null) {
  const value = host?.toLowerCase() ?? "";
  if (value.includes("zoho")) return "zoho" as const;
  if (value.includes("office365") || value.includes("outlook")) return "outlook" as const;
  if (value.includes("yahoo")) return "yahoo" as const;
  if (!value || value.includes("gmail")) return "gmail" as const;
  return "custom" as const;
}
