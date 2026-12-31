import { createClient } from "@supabase/supabase-js";

/** Server-only privileged connector. Never return its key or unrestricted rows to a client. */
export function createServiceClient() {
  if (typeof window !== "undefined") throw new Error("Server-only database connector");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server database service is not configured");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
}
