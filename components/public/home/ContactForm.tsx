"use client";

import { useAlert } from "@/components/ui/AlertProvider";
import Link from "next/link";
import CustomButton from "@/components/ui/CustomButton";
import { useRef, useState } from "react";
import { trackAnalytics } from "@/lib/analytics/events";
import type { RequestedItem } from "@/lib/inquiry/validation";

type Status = "idle" | "loading" | "success" | "error";
export default function ContactForm({ items = [], onSuccess, inlineFeedback=false, compact=false, onSubmitting }: { items?: RequestedItem[]; onSuccess?: () => void; inlineFeedback?: boolean; compact?: boolean; onSubmitting?: (busy:boolean)=>void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [error,setError]=useState("");
  const [status, setStatus] = useState<Status>("idle");
  const request = useRef<{ fingerprint: string; id: string } | null>(null);
  const submitting = useRef(false);
  const showAlert = useAlert();
  const isQuote = items.length > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    if (!name.trim() || !email.trim() || (!message.trim() && !isQuote)) {
      setError("Please fill all required fields.");
      if(!inlineFeedback)showAlert("Please fill all required fields", "error");
      return;
    }
    const fields = { name, email, phone, message, items, website };
    const fingerprint = JSON.stringify(fields);
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID() };
    submitting.current = true;onSubmitting?.(true);
    setStatus("loading");setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, requestId: request.current.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success !== true) throw new Error(data?.error || "Failed to submit inquiry");
      if (!data.duplicate) trackAnalytics("generate_lead", { lead_channel: "contact_form" });
      setStatus("success");
      if(!inlineFeedback)showAlert("Inquiry received. Thank you!", "success");
      request.current = null;
      setName(""); setEmail(""); setPhone(""); setMessage("");
      onSuccess?.();
    } catch (err) {
      const detail=err instanceof Error ? err.message : "Something went wrong";
      setError(detail);
      if(!inlineFeedback)showAlert(detail, "error");
      setStatus("error");
    } finally { submitting.current = false;onSubmitting?.(false); }
  }

  const fieldClass = "w-full rounded-full border py-3 px-6 md:text-xl border-input-border bg-input-background focus-visible:outline-2 focus-visible:outline-accent";
  return (
    <form onSubmit={handleSubmit} className={`w-full flex flex-col gap-4 bg-card-background rounded-3xl border border-input-border text-foreground ${compact?"p-4":"p-6"}`}>
      <h2 className={compact?"text-2xl font-medium":"text-4xl md:text-6xl font-thin"}>{isQuote ? "Request a quote." : "Get in Touch."}</h2>
      <p className="text-sm opacity-70">{isQuote ? "Send your selected stones together. We’ll contact you about availability and pricing." : "Tell us about your project and we’ll get in touch."}</p>
      <fieldset className="flex flex-col gap-3 min-w-0" disabled={status === "loading"}>
        <label className="flex flex-col gap-1">Your name <input className={fieldClass} required autoComplete="name" maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="flex flex-col gap-1">Email address <input className={fieldClass} type="email" required autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="flex flex-col gap-1">Phone (optional) <input className={fieldClass} type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={e => setPhone(e.target.value)} /></label>
        <label className="flex flex-col gap-1">{isQuote ? "Project notes (optional)" : "Your message"} <textarea rows={4} required={!isQuote} maxLength={3000} className="w-full rounded-3xl border py-3 px-6 md:text-xl border-input-border bg-input-background focus-visible:outline-2 focus-visible:outline-accent resize-y" value={message} onChange={e => setMessage(e.target.value)} /></label>
        <div aria-hidden="true" className="hidden"><label>Website <input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label></div>
        <p className="text-xs text-neutral-600">By sending, you agree that we may use the information you provide to respond to your inquiry. <Link className="underline" href="/privacy" target="_blank" rel="noopener">Privacy notice</Link>.</p>
        <CustomButton disabled={status === "loading"} className="rounded-full text-lg transition disabled:opacity-50">{status === "loading" ? "Sending..." : isQuote ? "Send Inquiry" : "Send message"}</CustomButton>
      </fieldset>
      {status === "success" && <p role="status" className="text-sm font-medium">Your inquiry has been received.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error} Your details are still here. You can retry or call us.</p>}
    </form>
  );
}
