"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/admin/Sidebar";
import { createSupabaseClient } from "@/lib/supabase/client";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
// ⬇️ for testing:
// const IDLE_TIMEOUT_MS = 10 * 1000; // 10 seconds

export default function ShellClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const supabase = createSupabaseClient();

  const lastActivityRef = useRef<number>(Date.now());
  const intervalRef = useRef<number | null>(null);

  function markActivity() {
    lastActivityRef.current = Date.now();
  }

  useEffect(() => {
    const events = ["mousedown", "keydown", "touchstart", "click"];

    events.forEach((event) => window.addEventListener(event, markActivity));

    intervalRef.current = window.setInterval(async () => {
      const idleTime = Date.now() - lastActivityRef.current;

      if (idleTime >= IDLE_TIMEOUT_MS) {
        await supabase.auth.signOut();
        router.replace("/admin");
      }
    }, 1000); // check every second

    return () => {
      events.forEach((event) =>
        window.removeEventListener(event, markActivity)
      );

      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return (
    <div className="flex flex-col lg:flex-row h-screen w-full overflow-hidden bg-background text-foreground p-3 gap-3">
      <Sidebar />

      <main className="flex-1 bg-card-background rounded-4xl flex flex-col p-3 h-[calc(100vh-200px)] md:h-full">
        {children}
      </main>
    </div>
  );
}
