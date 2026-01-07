import Footer from "@/components/ui/Footer";
import type { Metadata } from "next";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://gaur-marble.vercel.app"
  ),
  title: "Gaur Marble & Granite",
  description: "Premium marble and granite catalogue",
  applicationName: "Gaur Marble & Granite",
  keywords: ["marble", "granite", "mixtures", "stone catalogue", "Gaur Marble"],
  authors: [{ name: "Gaur Marble" }],
  // Open Graph
  openGraph: {
    title: "Gaur Marble & Granite",
    description: "Premium marble and granite catalogue",
    url: "https://gaurmarble.com",
    siteName: "Gaur Marble",
    images: [
      {
        url: "/og-image.jpg", // generate & place in public/
        width: 1200,
        height: 630,
        alt: "Gaur Marble - premium stone",
      },
    ],
    type: "website",
  },
  // Twitter card
  twitter: {
    card: "summary_large_image",
    title: "Gaur Marble & Granite",
    description: "Premium marble and granite catalogue",
    images: ["/og-image.jpg"],
  },
  // icons & manifest
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  // robots (index, follow)
  robots: {
    index: true,
    follow: true,
    nocache: false,
  },
};

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <div className="flex flex-col p-3 gap-3">
        {children}
        <Footer />
      </div>
    </html>
  );
}
