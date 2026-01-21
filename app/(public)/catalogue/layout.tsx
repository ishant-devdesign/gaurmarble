import Header from "@/components/ui/Header";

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
