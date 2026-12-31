import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {GuideGridSkeleton} from "@/components/public/guides/GuideListShell";
import { ChevronLeft } from "lucide-react";
import { GuideBlocks } from "@/components/public/guides/GuideBlocks";
import { GuideCard } from "@/components/public/guides/GuideCard";
import { getPublishedGuide, getRelatedPublishedGuides, guidePath } from "@/lib/guides/public";
import { safeGuideImage, safeGuideLink } from "@/lib/guides/links";
import { SITE_URL } from "@/lib/seo";
type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {slug} = await params;
  try {
    const guide = await getPublishedGuide(slug);
    if (!guide) return { title: "Guide not found", robots: { index: false } };
    const title = guide.title + " | Gaur Marble & Granite";
    const description = guide.excerpt;
    const url = SITE_URL + guidePath(guide.slug);
    const images = [guide.cover && safeGuideImage(guide.cover.src) || "/og-image.jpg"];
    return { title, description, alternates: { canonical: url },
      openGraph: { type: "article", title, description, url, images, ...(guide.publishedAt ? { publishedTime: guide.publishedAt } : {}), ...(guide.updatedAt ? { modifiedTime: guide.updatedAt } : {}) },
      twitter: { card: "summary_large_image", title, description, images } };
  } catch { return { title: "Stone guide temporarily unavailable", robots: { index: false } }; }
}

async function RelatedGuides({slugs}:{slugs:string[]}){
  const related=await getRelatedPublishedGuides(slugs).catch(()=>[]);
  return related.length?<section className="py-8"><h2 className="text-3xl md:text-5xl font-thin mb-6">Continue reading</h2><div className="grid gap-3 md:grid-cols-2">{related.map((item,index)=><GuideCard guide={item} index={index} key={item.slug}/>)}</div></section>:null;
}

export default async function StoneGuidePage({params}: Props) {
  const {slug} = await params;
  const guide = await getPublishedGuide(slug);
  if (!guide) notFound();
  const relatedSlugs=(guide.relatedSlugs??[]).filter(slug=>slug!==guide.slug);
  const cover = guide.cover && safeGuideImage(guide.cover.src);
  const canonical = SITE_URL + guidePath(guide.slug);
  const structured = { "@context": "https://schema.org", "@type": "Article", headline: guide.title, description: guide.excerpt, url: canonical, mainEntityOfPage: canonical, author: { "@type": "Organization", name: "Gaur Marble & Granite", "@id": SITE_URL+"/#organization" }, publisher: { "@id": SITE_URL+"/#organization" }, ...(guide.publishedAt ? { datePublished: guide.publishedAt } : {}), ...(guide.updatedAt ? { dateModified: guide.updatedAt } : {}), ...(cover ? {image: new URL(cover, SITE_URL).href} : {}) };
  return <main className="flex flex-col gap-3">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(structured).replace(/</g,"\\u003c")}} />
    <article className="bg-white rounded-4xl px-6 sm:px-12 lg:px-20 py-10 md:py-16">
      <nav aria-label="Breadcrumb" className="mb-8"><Link href="/guides" className="inline-flex items-center gap-1 text-neutral-600 hover:text-black"><ChevronLeft size={18} aria-hidden/> All stone guides</Link></nav>
      <header className="max-w-5xl mb-12">
        <p className="text-sm uppercase tracking-widest text-neutral-600">{guide.category}</p>
        <h1 className="text-[clamp(2.8rem,6.5vw,6.5rem)] font-thin tracking-tight leading-[1.03] mt-5 mb-6">{guide.title}</h1>
        <p className="text-xl md:text-2xl leading-relaxed text-neutral-700 max-w-3xl">{guide.excerpt}</p>
        {guide.publishedAt && <p className="text-sm text-neutral-600 mt-4"><time dateTime={guide.publishedAt}>{new Intl.DateTimeFormat("en-IN", {dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(guide.publishedAt))}</time></p>}
      </header>
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element -- approved owned image
        <div className="w-full aspect-[2/1] max-h-[640px] rounded-3xl bg-neutral-100 mb-10 overflow-hidden"><img src={cover} alt={guide.cover?.alt ?? ""} width={1200} height={600} fetchPriority="high" className="w-full h-full object-contain" /></div>
      )}
      <div className="max-w-3xl mx-auto">
        <GuideBlocks blocks={guide.blocks} />
        {!!guide.sources?.length && <aside className="mt-14 pt-8 border-t border-neutral-200"><h2 className="text-2xl font-light mb-4">Further reading</h2><ul className="space-y-3 text-neutral-700">{guide.sources.map((source,index)=>{const href=safeGuideLink(source.href);return href&&<li key={index}><a href={href} className="underline underline-offset-4 hover:text-black">{source.label}</a></li>;})}</ul></aside>}
      </div>
    </article>
    {!!relatedSlugs.length&&<Suspense fallback={<section className="py-8"><h2 className="text-3xl md:text-5xl font-thin mb-6">Continue reading</h2><GuideGridSkeleton related count={Math.min(relatedSlugs.length,2)}/></section>}><RelatedGuides slugs={relatedSlugs}/></Suspense>}
    <section className="rounded-4xl bg-[#D9D9D9] p-6 sm:p-12 flex flex-col sm:flex-row sm:items-center gap-6 justify-between"><div><h2 className="text-3xl sm:text-5xl font-thin">Find stone for your space.</h2><p className="mt-3 text-neutral-700">Explore the catalogue or ask about your project.</p></div><div className="flex flex-wrap gap-2"><Link className="rounded-full bg-white px-6 py-3 hover:bg-neutral-100" href="/catalogue">Catalogue</Link><Link className="rounded-full bg-black px-6 py-3 text-white hover:bg-neutral-800" href="/#inquire">Inquire</Link></div></section>
  </main>;
}
