import {DeviceUnlockGate} from "@/components/admin/DeviceUnlockPanel";
import SessionGate from "@/components/admin/SessionGate";
import { requireAdmin } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "GMG Admin",
  robots: { index: false, follow: false },
};

export default async function FullscreenAdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <DeviceUnlockGate><SessionGate>{children}</SessionGate></DeviceUnlockGate>;
}
