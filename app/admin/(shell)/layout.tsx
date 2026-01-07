// app/admin/(shell)/layout.tsx
import { requireAdmin } from "@/lib/supabase/auth";
import ShellClient from "./ShellClient";

export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  return <ShellClient>{children}</ShellClient>;
}
