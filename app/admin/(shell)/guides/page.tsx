import { requireAdmin } from "@/lib/supabase/auth";
import GuidesClient from "./GuidesClient";
export const dynamic = "force-dynamic";
export default async function GuidesPage() {
  await requireAdmin();
  return <GuidesClient />;
}
