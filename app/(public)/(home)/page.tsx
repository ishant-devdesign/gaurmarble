import HomeCatalogue from "@/components/public/home/HomeCatalogue";
import HomeHero from "@/components/public/home/HomeHero";
import HomeInquire from "@/components/public/home/HomeInquire";
import HomeLegacy from "@/components/public/home/HomeLegacy";
import HomeMethodology from "@/components/public/home/HomeMethodology";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between scroll-mt-22 lg:scroll-mt-26">
      <section id="hero" className="w-full scroll-mt-22 lg:scroll-mt-26">
        <HomeHero />
      </section>

      <section id="catalogue" className="w-full scroll-mt-22 lg:scroll-mt-26">
        <HomeCatalogue />
      </section>

      <section id="legacy" className="w-full scroll-mt-22 lg:scroll-mt-26">
        <HomeLegacy />
      </section>

      <section id="methodology" className="w-full scroll-mt-22 lg:scroll-mt-26">
        <HomeMethodology />
      </section>

      <section id="inquire" className="w-full scroll-mt-22 lg:scroll-mt-26">
        <HomeInquire />
      </section>
    </main>
  );
}
