import {DeviceUnlockGate} from "@/components/admin/DeviceUnlockPanel";
// app/admin/(shell)/layout.tsx
import { requireAdmin } from "@/lib/supabase/auth";
import ShellClient from "./ShellClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "GMG Admin",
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

  return <DeviceUnlockGate><ShellClient>{children}</ShellClient></DeviceUnlockGate>;
}
