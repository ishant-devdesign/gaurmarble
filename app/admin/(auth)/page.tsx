"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { createSupabaseClient } from "@/lib/supabase/client";
import CustomButton from "@/components/ui/CustomButton";
import { useAlert } from "@/components/ui/AlertProvider";
import { motion, AnimatePresence } from "framer-motion";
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
  const sendingRef = useRef(false);

  // install / pwa states
  const [showInstallPopup, setShowInstallPopup] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  // token fallback states
  const [showTokenDialog, setShowTokenDialog] = useState(false);
  const [token, setToken] = useState("");
  const [dialogMsg, setDialogMsg] = useState<string | undefined>(undefined);
  const DISMISS_KEY = "gmg_admin_install_dismissed";

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

  const previewScreenshot = isMobile
    ? "/screenshots/admin-mobile.png"
    : "/screenshots/admin-desktop.png";

  const supabase = createSupabaseClient();
  const showAlert = useAlert();

  const isIOS =
    typeof navigator !== "undefined" &&
    /iPhone|iPad|iPod/i.test(navigator.userAgent);

  /**
   * Capture beforeinstallprompt — auto show popup
   */
  useEffect(() => {
    const dismissed = localStorage.getItem(DISMISS_KEY);
    if (dismissed === "true") return;

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallPopup(true);
      console.log("[PWA] beforeinstallprompt captured");
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  async function promptInstall() {
    if (!deferredPrompt) {
      showAlert("Install is not available right now.", "error");
      return;
    }

    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;

      setDeferredPrompt(null);
      setShowInstallPopup(false);

      if (choice?.outcome === "accepted") {
        showAlert("GMG Admin installed successfully.", "success");
      } else {
        showAlert("Install dismissed.", "info");
      }
    } catch (err) {
      console.error("install failed", err);
      showAlert("Install failed.", "error");
    }
  }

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
        setStatus("checking");
        try {
          const result=await fetch("/api/admin/sessions/current",{cache:"no-store"});
          if(!isMounted)return;
          if(result.status===423){window.location.replace("/admin/unlock");return;}
          if(result.ok){window.location.replace("/admin/device-setup");return;}
          if(result.status===401||result.status===403)await supabase.auth.signOut({scope:"local"});
          else showAlert("Login verification unavailable. Please try again.","error");
        }catch{showAlert("Unable to verify this login. Please try again.","error");}
        if(isMounted)setStatus("idle");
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
    const normalizedEmail = email.trim();
    if (!normalizedEmail || sendingRef.current || status === "loading" || status === "sent" || status === "checking") return;

    sendingRef.current = true;
    setEmail(normalizedEmail);
    setStatus("loading");
    try {
      const checkRes = await fetch("/api/admin/auth/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
      });
      if (!checkRes.ok) throw new Error("Login verification unavailable. Please try again.");
      const checkData = await checkRes.json();
      if (!checkData.authorized) {
        showAlert("This email is not authorized to access the admin panel.", "error");
        setStatus("idle");
        return;
      }
      const { error } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: { emailRedirectTo: `${window.location.origin}/api/admin/auth/callback` },
      });
      if (error) {
        const msg = error.message?.toLowerCase() ?? "";
        if (msg.includes("only request this after")) {
          const match = error.message.match(/after (\d+) seconds/i);
          const seconds = match ? Number(match[1]) : 30;
          showAlert(`Please wait ${seconds}s before requesting another login link.`, "error");
        } else {
          showAlert(error.message || "Failed to send login link.", "error");
        }
        setStatus("idle");
        return;
      }
      showAlert("Login link sent! Please check your email.", "success");
      setStatus("sent");
      setTimeout(() => setShowTokenDialog(true), 350);
    } catch {
      showAlert("Unable to request your login link. Please try again.", "error");
      setStatus("idle");
    } finally {
      sendingRef.current = false;
    }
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
      window.location.replace("/admin/device-setup");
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

          <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void handleSendLink(); }}>
            <div className="flex flex-col">
              <label htmlFor="admin-email" className="block text-sm mb-2">Email ID</label>

              <div className="flex gap-2 w-full rounded-full items-center border py-3 px-4 text-xl md:text-2xl outline-none border-input-border bg-input-background">
                <Mail className="text-gray-400 h-6 w-6 md:h-8 md:w-8" />
                <input
                  id="admin-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  enterKeyHint="send"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@email.com"
                  disabled={status === "loading" || status === "sent"}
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
                type="submit"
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
          </form>
        </div>
      </div>

      {/* RIGHT */}
      <div
        className="hidden md:flex items-end justify-start p-10 text-white w-full flex-1 h-full rounded-3xl"
        style={{
          backgroundImage: "url('/blackmarble-optimized.webp')",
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

      {/* TOKEN CONFIRM */}
      {showTokenDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          {/* Overlay */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowTokenDialog(false)}
          />

          {/* Dialog */}
          <div className="relative w-full max-w-md rounded-4xl bg-card-background p-6 shadow-lg">
            <h2 className="text-2xl font-semibold">
              Enter code from your email
            </h2>

            <p className="mt-2 text-md text-gray-600">
              If the magic link didn’t redirect, paste the token you received in
              your email here.
            </p>

            {/* Token Input */}
            <div className="mt-4">
              <label className="block text-sm mb-2">Verification Code</label>

              <input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your code here"
                className="w-full rounded-full border py-3 px-6 text-xl border-input-border bg-input-background outline-none"
              />
            </div>

            {/* Error */}
            {dialogMsg && (
              <div className="mt-3 text-sm text-red-600">{dialogMsg}</div>
            )}

            {/* Actions */}
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowTokenDialog(false);
                  setDialogMsg(undefined);
                }}
                className="rounded-full px-4 py-2 text-xl text-black bg-badge-background hover:bg-black/10"
              >
                Cancel
              </button>

              <button
                onClick={verifyToken}
                disabled={status === "loading"}
                className="rounded-full px-4 py-2 text-xl text-white bg-black hover:bg-black/80"
              >
                {status === "loading" ? "Verifying..." : "Verify & Sign in"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSTALL POPUP — desktop right / mobile bottom */}
      <AnimatePresence>
        {showInstallPopup && (
          <motion.div
            className="fixed inset-0 z-50 pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* Backdrop Blur */}
            <motion.div
              className="absolute inset-0 bg-black/30 backdrop-blur-md pointer-events-auto"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                localStorage.setItem(DISMISS_KEY, "true");
                setShowInstallPopup(false);
              }}
            />

            {/* Popup Panel */}
            <motion.div
              className="
          pointer-events-auto fixed bg-card-background/90 backdrop-blur-xl shadow-2xl 
          rounded-4xl p-6 border border-white/10
          right-6 bottom-6 w-[420px]
          max-md:left-4 max-md:right-4 max-md:bottom-4 max-md:w-auto
        "
              initial={{
                opacity: 0,
                x: window.innerWidth > 768 ? 90 : 0,
                y: window.innerWidth <= 768 ? 90 : 0,
                scale: 0.96,
              }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                x: window.innerWidth > 768 ? 90 : 0,
                y: window.innerWidth <= 768 ? 90 : 0,
                scale: 0.96,
              }}
              transition={{
                duration: 0.38,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {/* App Header */}
              <div className="flex items-center gap-3 mb-4">
                <img
                  src="/web-app-manifest-192x192.png"
                  className="h-12 w-12 rounded-xl shadow"
                  alt="GMG Admin"
                />
                <div>
                  <p className="text-sm font-medium">GMG Admin</p>
                  <p className="text-xs text-gray-500">
                    Gaur Marble & Granite Admin
                  </p>
                </div>
              </div>

              {/* Screenshot Preview */}
              <div className="flex justify-center items-center">
                <div className="mt-2 overflow-hidden rounded-xl shadow-md w-fit">
                  <img
                    src={previewScreenshot}
                    className="w-auto object-cover max-h-96"
                    alt="GMG Admin Preview"
                  />
                </div>
              </div>

              {/* Title */}
              <h3 className="text-xl font-semibold mt-4">Install GMG Admin</h3>

              <p className="text-sm text-gray-600 mt-2">
                Launch the admin like a real app — fullscreen, fast,
                offline-ready.
              </p>

              {/* iOS Instructions */}
              {isIOS && (
                <div className="mt-3 text-xs text-gray-500 leading-relaxed">
                  <p className="font-medium mb-1">On iPhone:</p>
                  <ol className="list-decimal ml-4 space-y-1">
                    <li>
                      Tap the <strong>Share</strong> icon
                    </li>
                    <li>
                      Select <strong>Add to Home Screen</strong>
                    </li>
                    <li>
                      Tap <strong>Add</strong>
                    </li>
                  </ol>
                </div>
              )}

              {/* Actions */}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  onClick={() => {
                    localStorage.setItem(DISMISS_KEY, "true");
                    setShowInstallPopup(false);
                  }}
                  className="rounded-full px-4 py-2 text-sm border hover:bg-gray-100"
                >
                  Later
                </button>

                {!isIOS && (
                  <button
                    onClick={promptInstall}
                    className="rounded-full px-4 py-2 text-sm bg-black text-white hover:bg-black/80"
                  >
                    Install
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
