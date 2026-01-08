"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { createSupabaseClient } from "@/lib/supabase/client";
import CustomButton from "@/components/ui/CustomButton";
import { useAlert } from "@/components/ui/AlertProvider";

type AuthStatus =
  | "checking"
  | "idle"
  | "loading"
  | "unauthorized"
  | "sent"
  | "error";

export default function AdminAuthPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<AuthStatus>("checking");

  const supabase = createSupabaseClient();
  const showAlert = useAlert();

  /**
   * 🔐 Silent session restore
   */
  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!isMounted) return;

      if (session) {
        // Smooth redirect UX
        setStatus("checking");
        window.location.replace("/admin/inventory");
      } else {
        setStatus("idle");
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, [supabase]);

  async function handleSendLink() {
    if (!email) return;

    setStatus("loading");

    // 1️⃣ Check allowlist
    const checkRes = await fetch("/api/admin/auth/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    const checkData = await checkRes.json();

    if (!checkData.authorized) {
      showAlert(
        "This email is not authorized to access the admin panel.",
        "error"
      );
      setStatus("idle");
      return;
    }

    // 2️⃣ Send magic link
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/api/admin/auth/callback`,
      },
    });

    if (error) {
      const msg = error.message?.toLowerCase() ?? "";

      if (msg.includes("only request this after")) {
        const match = error.message.match(/after (\d+) seconds/i);
        const seconds = match ? Number(match[1]) : 30;

        showAlert(
          `Please wait ${seconds}s before requesting another login link.`,
          "error"
        );

        setStatus("idle");
        return;
      }

      // ❌ Any other auth error
      showAlert(error.message || "Failed to send login link.", "error");
      setStatus("idle");
      return;
    }

    // ✅ Success
    showAlert("Login link sent! Please check your email.", "success");
    setStatus("sent");
  }

  // 🧘 Logging-you-back-in screen
  if (status === "checking") {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-gray-300 border-t-black" />
          <p className="text-sm">Restoring your admin session…</p>
        </div>
      </div>
    );
  }

  // 👇 Login UI (unchanged)
  return (
    <div className="h-screen bg-background flex items-center justify-center p-3 font-sans w-full gap-3">
      {/* LEFT */}
      <div className="p-6 md:p-10 flex flex-col justify-between w-full flex-1 rounded-4xl bg-card-background h-full">
        <div className="flex flex-col gap-8 justify-between h-full">
          <div className="flex flex-col gap-8">
            <a
              href="/"
              className="inline-flex items-center gap-2 text-md w-fit text-gray-500 hover:text-black hover:bg-badge-background px-3 py-2 rounded-full transition"
            >
              <ArrowLeft size={20} />
              Go Back to Home
            </a>

            <div className="text-xl font-medium">
              Gaur Marble <br /> & Granite
            </div>

            <h1 className="text-[clamp(4rem,9vw,9rem)] leading-none font-thin">
              Welcome <br />
              <span className="text-text-muted">Back.</span>
            </h1>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col">
              <label className="block text-sm mb-2">Email ID</label>

              <div className="flex gap-2 w-full rounded-full items-center border py-3 px-6 text-xl md:text-2xl outline-none border-input-border bg-input-background">
                <Mail className="text-gray-400 h-6 w-6 md:h-8 md:w-8" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@email.com"
                  disabled={status === "sent"}
                  className="bg-transparent outline-none flex-1"
                />
              </div>
            </div>

            <CustomButton
              onClick={handleSendLink}
              disabled={status === "loading" || status === "sent"}
              className="self-end"
            >
              {status === "loading" ? "Sending..." : "Login with Link"}
            </CustomButton>
          </div>
        </div>
      </div>

      {/* RIGHT */}
      <div
        className="hidden md:flex items-end justify-start p-10 text-white w-full flex-1 h-full rounded-3xl"
        style={{
          backgroundImage: "url('/blackmarble.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div>
          <h2 className="text-7xl font-thin">
            Pure <br />
            <span className="text-gray-400">Form.</span>
          </h2>

          <div className="mt-4 w-20 h-0.5 bg-white/50" />

          <p className="mt-4 text-white/80 font-light">
            <span className="text-2xl">
              “Architecture begins where engineering ends.”
            </span>
            <br />
            <br />
            <span className="opacity-60 text-md font-bold">
              - Walter Gropius
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
