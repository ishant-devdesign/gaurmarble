import { Suspense } from "react";

import CatalogueHero from "@/components/public/catalogue/CatalogueHero";
import PublicCatalogueClient from "@/components/public/catalogue/PublicCatalogueClient";
import PublicEntrySkeleton from "@/components/public/catalogue/PublicEntrySkeleton";
import LegacyCTA from "@/components/public/legacy/LegacyCTA";

export default function CataloguePage() {
  return (
    <>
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
        <PublicCatalogueClient />
      </Suspense>

      <LegacyCTA />
    </>
  );
}
