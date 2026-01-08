import CatalogueHeader from "@/components/ui/CatalogueHeader";

export default function CatalogueLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <CatalogueHeader />
      {children}
    </>
  );
}
