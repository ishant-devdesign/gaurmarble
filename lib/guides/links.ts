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

export function safeGuideVideo(value: string):string|undefined {
  // Owned video only. The editor checks the file exists in storage; never embed an external page.
  try{
    const url = new URL(value);
    const own = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    if(url.origin===own.origin&&url.protocol==="https:"&&!url.username&&!url.password&&!url.search&&!url.hash&&/^\/storage\/v1\/object\/public\/catalogue-images\/catalogue\/[a-zA-Z0-9._/-]+\.(?:mp4|webm)$/i.test(url.pathname)&&!url.pathname.includes(".."))return url.href;
  }catch{/* No unapproved local videos. */}
  return undefined;
}
