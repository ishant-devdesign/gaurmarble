"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { createSupabaseClient } from "@/lib/supabase/client";
import CustomButton from "@/components/ui/CustomButton";
import { useAlert } from "@/components/ui/AlertProvider";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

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

  const [showTokenDialog, setShowTokenDialog] = useState(false);
  const [token, setToken] = useState("");
  const [dialogMsg, setDialogMsg] = useState<string | undefined>(undefined);

  const [showInstallConfirm, setShowInstallConfirm] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  const supabase = createSupabaseClient();
  const showAlert = useAlert();

  useEffect(() => {
    let isMounted = true;
    async function restoreSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!isMounted) return;
      if (session) {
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

  // beforeinstallprompt to capture install event and show custom confirm
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // show install confirm modal (keeping same ConfirmDialog design)
      setShowInstallConfirm(true);
    };
    window.addEventListener("beforeinstallprompt", handler as EventListener);
    return () =>
      window.removeEventListener(
        "beforeinstallprompt",
        handler as EventListener,
      );
  }, []);

  async function promptInstall() {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      console.log("pwa choice", choice);
      setDeferredPrompt(null);
      setShowInstallConfirm(false);
    } catch (err) {
      console.error("install prompt failed", err);
    }
  }

  async function handleSendLink() {
    if (!email) return;

    setStatus("loading");

    const checkRes = await fetch("/api/admin/auth/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const checkData = await checkRes.json();

    if (!checkData.authorized) {
      showAlert(
        "This email is not authorized to access the admin panel.",
        "error",
      );
      setStatus("idle");
      return;
    }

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
          "error",
        );
        setStatus("idle");
        return;
      }
      showAlert(error.message || "Failed to send login link.", "error");
      setStatus("idle");
      return;
    }

    showAlert("Login link sent! Please check your email.", "success");
    setStatus("sent");
    // open token dialog after short delay — encourages fallback flow
    setTimeout(() => setShowTokenDialog(true), 350);
  }

  async function verifyToken() {
    if (!email || !token) {
      setDialogMsg("Please enter both email and the code from your email.");
      return;
    }

    setDialogMsg(undefined);
    try {
      setStatus("loading");
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: token.trim(),
        type: "email",
      });

      if (error) {
        setStatus("error");
        setDialogMsg(error.message || "Invalid or expired token.");
        return;
      }

      setStatus("checking");
      window.location.replace("/admin/inventory");
    } catch (err: any) {
      console.error("verify token failed", err);
      setStatus("error");
      setDialogMsg(err?.message || "Unexpected error");
    }
  }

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

              <div className="flex gap-2 w-full rounded-full items-center border py-3 px-4 text-xl md:text-2xl outline-none border-input-border bg-input-background">
                <Mail className="text-gray-400 h-6 w-6 md:h-8 md:w-8" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@email.com"
                  disabled={status === "sent"}
                  className="bg-transparent outline-none flex-1 w-full"
                />

                <button
                  type="button"
                  onClick={() => setShowTokenDialog(true)}
                  className="ml-2 px-3 py-2 rounded-full bg-transparent border border-input-border text-sm hover:bg-gray-100 whitespace-nowrap"
                >
                  Enter code
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <CustomButton
                onClick={handleSendLink}
                disabled={status === "loading" || status === "sent"}
                className="self-end"
              >
                {status === "loading"
                  ? "Sending..."
                  : status === "sent"
                    ? "Link sent"
                    : "Login with Link"}
              </CustomButton>
            </div>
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

      {/* Token ConfirmDialog (same UI language) */}
      <ConfirmDialog
        open={showTokenDialog}
        title="Enter code from your email"
        description="If the magic link didn't redirect, paste the token you received in your email here. You can also paste directly from clipboard."
        confirmText="Verify & Sign in"
        cancelText="Cancel"
        loading={status === "loading"}
        onCancel={() => {
          setShowTokenDialog(false);
          setDialogMsg(undefined);
        }}
        onConfirm={() => verifyToken()}
      />

      {showTokenDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowTokenDialog(false)}
          />
          <div className="relative w-full max-w-md rounded-4xl bg-card-background p-6 shadow-lg">
            <h2 className="text-2xl font-semibold">
              Enter code from your email
            </h2>
            <p className="mt-2 text-md text-gray-600">
              Paste the token below. Use the Paste button to pull from your
              clipboard.
            </p>

            <div className="mt-4">
              <label className="block text-sm mb-2">Code</label>
              <div className="flex gap-2">
                <input
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="w-full rounded-full border py-3 px-6 text-xl border-input-border bg-input-background outline-none"
                  placeholder="Enter the code"
                />
              </div>
            </div>

            {dialogMsg && (
              <div className="mt-3 text-sm text-red-600">{dialogMsg}</div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setShowTokenDialog(false)}
                className="rounded-full px-4 py-2 text-xl text-black bg-badge-background hover:bg-black/10"
              >
                Cancel
              </button>
              <button
                onClick={() => verifyToken()}
                className="rounded-full px-4 py-2 text-xl text-white bg-black hover:bg-black/80"
              >
                Verify & Sign in
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Install ConfirmDialog */}
      <ConfirmDialog
        open={showInstallConfirm}
        title="Install Admin"
        description="Add the admin to your device for quick access. You'll be able to open it like an app."
        confirmText="Install"
        cancelText="Later"
        onCancel={() => setShowInstallConfirm(false)}
        onConfirm={() => promptInstall()}
      />
    </div>
  );
}
