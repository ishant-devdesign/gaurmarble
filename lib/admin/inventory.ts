export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function tagFilterAliases(input: string | null) {
  const ids = [...new Set((input ?? "").split(",").filter(Boolean))];
  if (ids.length > 20 || ids.some(id => !uuidPattern.test(id))) return null;
  return ids.map((id,index) => ({id,alias:`filter_tag_${index}`}));
}
export function inventoryPage(value: string | null, fallback: number, max: number) {
  const n = Number(value ?? fallback);
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n,max) : fallback;
}
// PostgREST OR accepts quoted literal operands, with backslash/quote escaped.
export function searchExpression(query: string, fields: string[]) {
  const value = query.replace(/\\/g,"\\\\").replace(/"/g,'\\"');
  return fields.map(field => `${field}.ilike."%${value}%"`).join(",");
}
