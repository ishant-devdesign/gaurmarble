import { pageMetadata } from "@/lib/seo";

import Header from "@/components/ui/Header";

export const metadata = pageMetadata("/catalogue");

export default function CatalogueLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Header variant="catalogue" />
      {children}
    </>
  );
}
