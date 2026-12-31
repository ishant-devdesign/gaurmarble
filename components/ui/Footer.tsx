import { business } from "@/lib/business";
import Link from "next/link";
import { CookieSettingsButton } from "@/components/analytics/AnalyticsConsent";

export default function Footer() {
  return (
    <footer className="bg-[#D9D9D9] rounded-4xl p-10 md:p-20 flex flex-col gap-24">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <h2 className="text-[clamp(3rem,9vw,9rem)] md:text-[clamp(4rem,9vw,9rem)] font-thin leading-none">
            Gaur Marble <br /> & Granite
          </h2>
        </div>

        <div className="text-xl md:text-3xl lg:text-4xl xl:text-5xl text-black flex flex-col font-thin justify-between gap-6 w-full">
          <div className="w-full break-words">
            <p><a href={"mailto:"+business.email} data-gaur-contact="email" className="hover:underline">{business.email}</a></p>
            <p><a href={"tel:"+business.phone} data-gaur-contact="phone" className="hover:underline">{business.displayPhone}</a></p>
          </div>
          <p className="text-base"><a href={business.mapsUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">{business.locality}</a></p>
          <nav aria-label="Explore" className="flex flex-wrap gap-x-5 gap-y-2 text-base font-medium"><Link href="/catalogue" className="hover:underline">Catalogue</Link><Link href="/guides" className="hover:underline">Stone guides</Link><Link href="/legacy" className="hover:underline">Legacy</Link><Link href="/contact" className="hover:underline">Contact & directions</Link></nav>
          <p className="text-2xl text-neutral-600 font-medium">
            Timeless stone. Crafted by nature, perfected by us.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 md:gap-4 justify-between items-center leading-none text-sm md:text-lg max-w-6xl mx-auto text-neutral-600 w-full">
        <Link href="/catalogue-information" className="hover:underline">Catalogue notes</Link>
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M6.3327 1.17858C6.71094 -0.392861 8.88906 -0.392861 9.2673 1.17858L10.0748 4.53346C10.2093 5.09244 10.6349 5.52888 11.1799 5.66687L14.4509 6.49508C15.983 6.88302 15.983 9.11698 14.4509 9.50492L11.1799 10.3331C10.6349 10.4711 10.2093 10.9076 10.0748 11.4665L9.2673 14.8214C8.88906 16.3929 6.71094 16.3929 6.3327 14.8214L5.5252 11.4665C5.39066 10.9076 4.96513 10.4711 4.42013 10.3331L1.14912 9.50492C-0.383039 9.11698 -0.38304 6.88302 1.14912 6.49508L4.42013 5.66687C4.96513 5.52888 5.39066 5.09244 5.5252 4.53347L6.3327 1.17858Z"
            fill="black"
          />
        </svg>
        <Link href="/privacy" className="hover:underline">Privacy</Link>
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M6.3327 1.17858C6.71094 -0.392861 8.88906 -0.392861 9.2673 1.17858L10.0748 4.53346C10.2093 5.09244 10.6349 5.52888 11.1799 5.66687L14.4509 6.49508C15.983 6.88302 15.983 9.11698 14.4509 9.50492L11.1799 10.3331C10.6349 10.4711 10.2093 10.9076 10.0748 11.4665L9.2673 14.8214C8.88906 16.3929 6.71094 16.3929 6.3327 14.8214L5.5252 11.4665C5.39066 10.9076 4.96513 10.4711 4.42013 10.3331L1.14912 9.50492C-0.383039 9.11698 -0.38304 6.88302 1.14912 6.49508L4.42013 5.66687C4.96513 5.52888 5.39066 5.09244 5.5252 4.53347L6.3327 1.17858Z"
            fill="black"
          />
        </svg>
        <CookieSettingsButton />
      </div>
    </footer>
  );
}
