import { Suspense } from "react";
import { getPublishedStonePage, getPublishedStone } from "@/lib/db/public-stones";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

import CatalogueHero from "@/components/public/catalogue/CatalogueHero";
import PublicCatalogueClient from "@/components/public/catalogue/PublicCatalogueClient";
import PublicEntrySkeleton from "@/components/public/catalogue/PublicEntrySkeleton";
import LegacyCTA from "@/components/public/legacy/LegacyCTA";

type Props = {searchParams: Promise<Record<string,string|string[]|undefined>>};
export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
  const query=await searchParams;
  return {...pageMetadata("/catalogue"),...(query.q||query.tags||query.stone?{robots:{index:false,follow:true}}:{})};
}
export default async function CataloguePage({searchParams}:Props) {
  const query=await searchParams;
  const initialPage=query.q||query.tags?null:await getPublishedStonePage().catch(()=>null);
  const preselect=typeof query.stone==="string"?await getPublishedStone(query.stone).catch(()=>null):null;
  return (
    <main className="flex flex-col gap-3">
      <div className="w-full scroll-mt-22 lg:scroll-mt-26">
        <CatalogueHero />
      </div>

      <Suspense
        fallback={
          <div role="status" aria-busy="true" className="max-w-7xl mx-auto grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 p-3">
            <span className="sr-only">Loading catalogue</span>
            {Array.from({ length: 6 }).map((_, i) => (
              <PublicEntrySkeleton key={i} />
            ))}
          </div>
        }
      >
        <PublicCatalogueClient initialPage={initialPage} preselect={preselect} preselectRequested={typeof query.stone==="string"} />
      </Suspense>

      <LegacyCTA />
    </main>
  );
}
