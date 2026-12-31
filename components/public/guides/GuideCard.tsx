import revealStyles from "@/components/ui/skeleton/Skeleton.module.css";
import Link from "next/link";
import GuideCardPending from "./GuideCardPending";
import type { GuideSummary } from "@/lib/guides/types";
import { safeGuideImage } from "@/lib/guides/links";

export function GuideCard({ guide, index }: { guide: GuideSummary; index: number }) {
  const cover = guide.cover && safeGuideImage(guide.cover.src);
  return <Link href={"/guides/" + encodeURIComponent(guide.slug)} className={`${revealStyles.reveal} group flex flex-col bg-white rounded-4xl p-6 md:p-8 gap-5 min-h-64 outline-offset-4 hover:bg-neutral-50 motion-safe:transition-colors`} style={{animationDelay:`${Math.min(index,5)*35}ms`}}>
    {cover && (
      // eslint-disable-next-line @next/next/no-img-element -- owned approved guide image
      <img src={cover} alt={guide.cover?.alt ?? ""} loading="lazy" width={1200} height={600} className="w-full rounded-2xl aspect-[2/1] object-cover bg-neutral-100" />
    )}
    <div className="flex justify-between items-start"><span className="rounded-full px-3 py-1 border border-neutral-200 text-sm text-neutral-700">{guide.category}</span><span className="text-3xl font-thin text-neutral-400">{String(index + 1).padStart(2, "0")}</span></div>
    <h2 className="text-3xl lg:text-4xl font-thin tracking-tight leading-tight text-black">{guide.title}</h2>
    <p className="text-neutral-600 leading-relaxed">{guide.excerpt}</p>
    <GuideCardPending/>
  </Link>;
}
