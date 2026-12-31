export function safeGuideLink(value: string): string | undefined {
  if (/^\/(?!\/|\\)[^\s\\]*$/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}
export function safeGuideImage(value: string): string | undefined {
  if (/^\/(?!\/|\\)[^\s\\]+\.(?:jpg|jpeg|png|webp|avif|gif)$/i.test(value)) return value;
  try {
    const url = new URL(value);
    const own = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    if (url.protocol === "https:" && url.origin === own.origin && !url.username && !url.password && /^\/storage\/v1\/object\/public\/(?:catalogue-images|guide-images)\//.test(url.pathname)) return url.href;
  } catch { /* invalid URL */ }
  return undefined;
}
