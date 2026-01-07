import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { AlertProvider } from "@/components/ui/AlertProvider";
import Footer from "@/components/ui/Footer";

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  weight: ["100", "200", "300", "400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "Gaur Marble & Granite",
  description: "Premium marble and granite catalogue",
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
