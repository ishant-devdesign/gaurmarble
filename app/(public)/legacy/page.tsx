import LegacyCTA from "@/components/public/legacy/LegacyCTA";
import LegacyFoundation from "@/components/public/legacy/LegacyFoundation";
import LegacyHero from "@/components/public/legacy/LegacyHero";
import LegacyIconicWork from "@/components/public/legacy/LegacyIconicWork";
import LegacyPhilosophy from "@/components/public/legacy/LegacyPhilosophy";
import LegacyQuote from "@/components/public/legacy/LegacyQuote";

export default function LegacyPage() {
  return (
    <main className="flex flex-col gap-3">
      <div className="w-full scroll-mt-22 lg:scroll-mt-26">
        <LegacyHero />
      </div>
      <LegacyFoundation />
      <LegacyQuote />
      <LegacyIconicWork />
      <LegacyCTA />
    </main>
  );
}
