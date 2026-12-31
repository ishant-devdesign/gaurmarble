import type { MetadataRoute } from "next";
import { SITE_URL, publicPages } from "@/lib/seo";
import { getPublishedStoneSitemap } from "@/lib/db/public-stones";
import { stonePath } from "@/lib/catalogue/public-stone";
import { getPublishedGuides, guidePath } from "@/lib/guides/public";
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [...Object.keys(publicPages).map((path) => ({ url: SITE_URL + (path === "/" ? "" : path) })), { url: SITE_URL + "/guides" }, {url:SITE_URL+"/privacy"},{url:SITE_URL+"/catalogue-information"}];
  try {
    for (const guide of await getPublishedGuides()) {
      base.push({ url: SITE_URL + guidePath(guide.slug), ...(guide.updatedAt ? { lastModified: guide.updatedAt } : {}) });
    }
  } catch { /* retain existing public routes if guides temporarily unavailable */ }
  try {
    for(const stone of await getPublishedStoneSitemap()) {
      base.push({url:SITE_URL+stonePath(stone.id),...(stone.updated_at?{lastModified:stone.updated_at}:{})});
    }
  } catch { /* retain core and guide URLs when the catalogue database is unavailable */ }
  return base;
}
