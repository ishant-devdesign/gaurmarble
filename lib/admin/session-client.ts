"use client";
import { createSupabaseClient } from "@/lib/supabase/client";
export async function clearLocalLogin() {
  try { await createSupabaseClient().auth.signOut({scope:"local"}); } catch { /* do not claim remote Auth revocation */ }
}
export async function signOutHere() {
  try {
    await fetch("/api/admin/sessions/end",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:"current"}),cache:"no-store"});
  } catch { /* local signout still attempted */ }
  await clearLocalLogin();
  window.location.replace("/admin");
}
