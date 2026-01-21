import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { AlertProvider } from "@/components/ui/AlertProvider";

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  weight: ["100", "200", "300", "400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://gaur-marble.vercel.app"
  ),
  title: "Gaur Marble & Granite",
  description: "Quality Stone for Every Space.",
  applicationName: "Gaur Marble & Granite",
  keywords: ["marble", "granite", "mixtures", "stone catalogue", "Gaur Marble"],
  authors: [{ name: "Gaur Marble" }],
  // Open Graph
  openGraph: {
    title: "Gaur Marble & Granite",
    description: "Quality Stone for Every Space.",
    url: "https://gaurmarble.com",
    siteName: "Gaur Marble",
    images: [
      {
        url: "/og-image.jpg", // generate & place in public/
        width: 1200,
        height: 630,
        alt: "Gaur Marble",
      },
    ],
    type: "website",
  },
  // Twitter card
  twitter: {
    card: "summary_large_image",
    title: "Gaur Marble & Granite",
    description: "Quality Stone for Every Space.",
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${archivo.variable} antialiased`}>
        <AlertProvider>{children}</AlertProvider>
      </body>
    </html>
  );
}
