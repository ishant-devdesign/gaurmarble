import CatalogueHero from "@/components/public/catalogue/CatalogueHero";
import PublicCatalogueClient from "@/components/public/catalogue/PublicCatalogueClient";
import LegacyCTA from "@/components/public/legacy/LegacyCTA";

export default function CataloguePage() {
  return (
    <>
      <div className="w-full scroll-mt-22 lg:scroll-mt-26">
        <CatalogueHero />
      </div>
      <PublicCatalogueClient />
      <LegacyCTA />
    </>
  );
}
