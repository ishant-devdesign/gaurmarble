import type { Metadata } from "next";
import GuideListShell, {guideGrid} from "@/components/public/guides/GuideListShell";
import { SITE_URL } from "@/lib/seo";
import { getPublishedGuides } from "@/lib/guides/public";
import { GuideCard } from "@/components/public/guides/GuideCard";

const title = "Stone Guides | Gaur Marble & Granite";
const description = "Practical guides to choosing, measuring, buying and caring for marble and granite, with application-specific stone advice and checklists.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: SITE_URL + "/guides" },
  openGraph: { title, description, url: SITE_URL + "/guides", type: "website", images: ["/og-image.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/og-image.jpg"] },
};
export const dynamic = "force-dynamic";

export default async function StoneGuidesPage() {
  let guides: Awaited<ReturnType<typeof getPublishedGuides>> = [];
  let error = false;
  try { guides = await getPublishedGuides(); } catch { error = true; }
  return <GuideListShell>
    {error ? <div role="status" className="bg-white rounded-4xl p-8 space-y-4"><p>The guides are temporarily unavailable. Please try again.</p><a href="/guides" className="inline-flex bg-black rounded-full px-6 py-3 text-white">Retry</a></div> : guides.length ? <section aria-label="All stone guides" className={guideGrid}>{guides.map((guide,index)=><GuideCard key={guide.slug} guide={guide} index={index} />)}</section> : <p className="bg-white rounded-4xl p-8">No guides have been published yet.</p>}
  </GuideListShell>;
}
