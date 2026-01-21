import Header from "@/components/ui/Header";
import HomeHeader from "@/components/ui/Header";

export default function HomeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Header variant="home" />
      {children}
    </>
  );
}
