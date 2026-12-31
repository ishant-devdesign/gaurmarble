import { pageMetadata } from "@/lib/seo";

import Header from "@/components/ui/Header";

export const metadata = pageMetadata("/");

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
