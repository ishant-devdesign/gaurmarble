import Footer from "@/components/ui/Footer";
import ScrollToTop from "@/components/ui/ScrollToTop";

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
        <ScrollToTop />
      </div>
    </html>
  );
}
