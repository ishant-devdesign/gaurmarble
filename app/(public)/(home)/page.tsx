import HomeCatalogue from "@/components/public/home/HomeCatalogue";
import HomeHero from "@/components/public/home/HomeHero";
import HomeInquire from "@/components/public/home/HomeInquire";
import HomeLegacy from "@/components/public/home/HomeLegacy";
import HomeMethodology from "@/components/public/home/HomeMethodology";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between">
      <HomeHero />
      <HomeCatalogue />
      <HomeLegacy />
      <HomeMethodology />
      <HomeInquire />
    </main>
  );
}
