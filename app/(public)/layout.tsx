import { business } from "@/lib/business";
import Footer from "@/components/ui/Footer";
import AnalyticsConsent from "@/components/analytics/AnalyticsConsent";
import { SITE_URL } from "@/lib/seo";
import ScrollToTop from "@/components/ui/ScrollToTop";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", "@id": SITE_URL + "/#organization", name: "Gaur Marble & Granite", url: SITE_URL, foundingDate: "1995", logo: SITE_URL + "/web-app-manifest-512x512.png", email: business.email, telephone: business.phone, location: {"@type":"Place", name:business.name, address: {"@type":"PostalAddress", addressLocality:"Faridabad",addressRegion:"Haryana",addressCountry:"IN",streetAddress:"Marble Market, Sector 21C"},hasMap:business.mapsUrl} }).replace(/</g, "\\u003c") }} />
      <div className="flex flex-col p-3 gap-3">
        {children}
        <Footer />
        <ScrollToTop />
        <AnalyticsConsent />
      </div>
    </>
  );
}
