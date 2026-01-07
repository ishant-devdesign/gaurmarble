import Footer from "@/components/ui/Footer";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col p-3 gap-3">
      {children}
      <Footer />
    </div>
  );
}
