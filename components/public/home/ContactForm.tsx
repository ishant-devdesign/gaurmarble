"use client";

import { useAlert } from "@/components/ui/AlertProvider";
import CustomButton from "@/components/ui/CustomButton";
import { useState } from "react";

type Status = "idle" | "loading" | "success" | "error";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const showAlert = useAlert();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!name || !email || !message) {
      showAlert("Please fill all required fields", "error");
      return;
    }

    setStatus("loading");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, message }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to send message");
      }

      setStatus("success");
      showAlert("Message sent successfully!", "success");

      setName("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch (err: any) {
      console.error("Contact form error:", err);
      showAlert(err.message || "Something went wrong", "error");
      setStatus("error");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full flex flex-col gap-4 bg-card-background p-6 rounded-3xl border border-input-border text-foreground"
    >
      <div className="flex flex-col w-full h-full">
        <h2 className="text-6xl font-thin">Get in Touch.</h2>
      </div>

      <input
        className="w-full rounded-full border py-3 px-6 md:text-2xl border-input-border bg-input-background outline-none"
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <input
        type="email"
        className="w-full rounded-full border py-3 px-6 md:text-2xl border-input-border bg-input-background outline-none"
        placeholder="Email address"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <input
        className="w-full rounded-full border py-3 px-6 md:text-2xl border-input-border bg-input-background outline-none"
        placeholder="Phone (optional)"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />

      <textarea
        rows={4}
        className="w-full rounded-4xl border py-3 px-6 md:text-2xl border-input-border bg-input-background outline-none resize-y min-h-14.5"
        placeholder="Your message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />

      <CustomButton
        disabled={status === "loading"}
        className="rounded-full bg-foreground text-lg transition disabled:opacity-50"
      >
        {status === "loading" ? "Sending..." : "Send message"}
      </CustomButton>
    </form>
  );
}
