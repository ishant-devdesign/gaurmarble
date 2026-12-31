import type { Metadata } from "next";
import Link from "next/link";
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
  return <main className="flex flex-col gap-3">
    <section className="rounded-4xl bg-white py-12 sm:py-20 px-6 sm:px-12 lg:px-20 grid md:grid-cols-[1.65fr_1fr] md:items-end gap-8">
      <div><p className="text-sm uppercase tracking-[.22em] text-neutral-600 mb-5">The stone journal</p><h1 className="text-[clamp(3rem,8vw,8rem)] font-thin tracking-tight leading-[.95]">Before you<br/> choose stone.</h1></div>
      <div><p className="text-lg md:text-xl text-neutral-700 leading-relaxed mb-5">From a first sample to a finished space. Learn how to compare materials, plan your order and keep the surface looking its best.</p><Link href="/catalogue" className="inline-flex bg-black rounded-full px-6 py-3 text-white font-medium hover:bg-neutral-800">Explore the catalogue</Link></div>
    </section>
    {error ? <p role="status" className="bg-white rounded-4xl p-8">The guides are temporarily unavailable. Please try again later.</p> : guides.length ? <section aria-label="All stone guides" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">{guides.map((guide,index)=><GuideCard key={guide.slug} guide={guide} index={index} />)}</section> : <p className="bg-white rounded-4xl p-8">No guides have been published yet.</p>}
    <section className="rounded-4xl bg-[#D9D9D9] p-6 sm:p-12 flex flex-col sm:flex-row sm:items-center gap-6 justify-between"><div><h2 className="text-3xl sm:text-5xl font-thin">Have a project in mind?</h2><p className="mt-3 text-neutral-700">Tell us your application, dimensions and preferences.</p></div><Link className="rounded-full bg-black px-7 py-4 text-white shrink-0 text-center hover:bg-neutral-800" href="/#inquire">Send an inquiry</Link></section>
  </main>;
}
