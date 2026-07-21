// lib/supabase/server.ts
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Read-only server client (safe for Server Components / layouts).
 * It can read cookies but will NOT attempt to write them.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        // noop — prevents Next.js cookie-write errors when used in contexts that disallow writes
        setAll() {
          /* intentionally noop */
        },
      },
    },
  );
}

/**
 * Write-enabled server client (only use in Route Handlers / Server Actions).
 * This one WILL call cookieStore.set(...) using the correct signature,
 * so it must not be used inside Server Components.
 */
export async function createSupabaseServerClientWithCookies() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        // IMPORTANT: next/headers cookieStore.set expects a single object argument.
        // e.g. cookieStore.set({ name, value, path, ...options })
        setAll(
          cookiesToSet: Array<{ name: string; value: string; options?: any }>,
        ) {
          cookiesToSet.forEach(({ name, value, options }) => {
            // merge options into the object form expected by cookieStore.set
            cookieStore.set({ name, value, ...(options || {}) });
          });
        },
        // optional helper to remove cookies if needed
        removeAll(names: string[]) {
          names.forEach((name) => cookieStore.delete(name));
        },
      },
    },
  );
}
