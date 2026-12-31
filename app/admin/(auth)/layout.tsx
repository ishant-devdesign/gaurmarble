import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "GMG Admin Login",
  robots: { index: false, follow: false },
};

export default function AdminAuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {/* PWA manifest ONLY for login page */}
      <link rel="manifest" href="/admin/manifest.json" />
      <meta name="theme-color" content="#0b5cff" />

      {children}
    </>
  );
}
