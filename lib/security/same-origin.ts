/** Next may construct Request.url from its internal listener rather than the
 * actual browser Host. Keep the CSRF check strict while accepting that proxy
 * representation: never trust forwarded host or origin alone. */
export function isSameOriginMutation(request: Request): boolean {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (!origin || (site && site !== "same-origin")) return false;
  try {
    const sender = new URL(origin), target = new URL(request.url);
    if (sender.origin !== origin || !["http:", "https:"].includes(sender.protocol)) return false;
    if (sender.origin === target.origin) return true;
    const host = request.headers.get("host");
    return Boolean(host && sender.host === host.toLowerCase() &&
      (sender.protocol === target.protocol || (site === "same-origin" && sender.protocol === "https:")));
  } catch { return false; }
}
