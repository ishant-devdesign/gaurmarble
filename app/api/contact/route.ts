import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import nodemailer from "nodemailer";
import {smtpHealthConfig} from "@/lib/email/smtp-health";
import { createServiceClient } from "@/lib/supabase/service";
import { renderTemplate } from "@/lib/email/templates";
import { inquirySubject, sendInquiryNotifications, type NotificationReference } from "@/lib/email/notification-thread";
import { escapeHtml, quoteText, validateInquiry, ValidationError, type QuoteItem } from "@/lib/inquiry/validation";
import { getWhatsAppAlertConfig, notifyStoredInquiryByWhatsApp } from "@/lib/whatsapp/inquiry-alert";

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 30000) return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  let inquiry;
  try {
    inquiry = validateInquiry(JSON.parse(raw));
  } catch (err) {
    return NextResponse.json({ error: err instanceof ValidationError ? err.message : "Invalid request" }, { status: 400 });
  }

  const { requestId, name, email, phone, message, items } = inquiry;
  const fingerprint = createHash("sha256").update(JSON.stringify(inquiry)).digest("hex");
  try {
    const supabase = createServiceClient();
    // A retry of a saved request does not send another email.
    const { data: existing, error: lookupError } = await supabase.from("contact_messages").select("request_hash").eq("request_id", requestId).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) return existing.request_hash === fingerprint
      ? NextResponse.json({ success: true, duplicate: true })
      : NextResponse.json({ error: "This request ID was already used. Please try again." }, { status: 409 });

    // Bound server-side duplicate/spam pressure by normalized sender. DB policy further restricts anonymous inserts.
    const { count, error: countError } = await supabase.from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("email", email).gte("created_at", new Date(Date.now() - 15 * 60_000).toISOString());
    if (countError) throw countError;
    if ((count ?? 0) >= 5) return NextResponse.json({ error: "Too many inquiries. Please wait and try again." }, { status: 429 });

    let quoteItems: QuoteItem[] = [];
    if (items.length) {
      const { data, error } = await supabase.from("catalogue_entries").select("id,name,serial_number").eq("status", "published").in("id", items.map(item => item.id));
      if (error) throw error;
      const byId = new Map((data ?? []).map(row => [row.id, row]));
      if (byId.size !== items.length) return NextResponse.json({ error: "A selected stone is no longer available. Please review your shortlist." }, { status: 422 });
      quoteItems = items.map(item => ({ ...item, name: byId.get(item.id)!.name, serial_number: byId.get(item.id)!.serial_number }));
    }
    const { error: insertError } = await supabase.from("contact_messages").insert({
      name, email, phone, message, status: "new", request_id: requestId, request_hash: fingerprint,
      quote_items: quoteItems, notification_status: "pending",
    });
    if (insertError) {
      if (insertError.code === "23505") {
        const { data: raced } = await supabase.from("contact_messages").select("request_hash").eq("request_id", requestId).maybeSingle();
        if (raced?.request_hash === fingerprint) return NextResponse.json({ success: true, duplicate: true });
        return NextResponse.json({ error: "This request ID was already used. Please try again." }, { status: 409 });
      }
      throw insertError;
    }

    // Optional, independent staff notification. Start only after a successful
    // insert; a replay never re-sends. The ledger reserves a durable daily slot.
    const whatsappAlert=notifyStoredInquiryByWhatsApp({
      requestId,inquiry:{name,email,phone,message,quote_items:quoteItems},configuration:getWhatsAppAlertConfig(),
      ledger:{
        claim:async(id,skip)=>{const {data,error}=await supabase.rpc("gaur_claim_whatsapp_alert",{p_request_id:id,p_skip:skip}).abortSignal(AbortSignal.timeout(4000));if(error)throw error;return data;},
        finish:async(id,status)=>{const {data,error}=await supabase.rpc("gaur_finish_whatsapp_alert",{p_request_id:id,p_status:status}).abortSignal(AbortSignal.timeout(4000));if(error)throw error;return data;},
      },warn:()=>console.warn("Inquiry stored; WhatsApp alert incomplete"),
    });

    // Inbox storage is the source of truth. An email-provider failure must not make customers resubmit.
    let notificationStatus = "failed";
    let notificationReference: NotificationReference | null = null;
    try {
      const { data: settings, error: settingsError } = await supabase.from("system_settings")
        .select("*")
        .limit(1).single();
      if (settingsError || !settings?.system_email || !settings.email_app_password) throw new Error("Notification not configured");
      const config=smtpHealthConfig(settings);
      if(!config)throw new Error("Notification not configured");
      const {auth,...endpoint}=config;
      const transporter = nodemailer.createTransport({...endpoint,auth:{user:auth.user,pass:auth.password}});
      const text = [message, quoteItems.length ? "Selected stones:\n" + quoteText(quoteItems) : ""].filter(Boolean).join("\n\n");
      const messageHtml = escapeHtml(text).replace(/\r?\n/g, "<br/>");
      const siteUrl = settings.site_url || "https://gaurmarble.com";
      const fromName = settings.from_name || "Gaur Marble & Granite";
      const template = { name, email, phone, messageHtml, siteUrl, logo: settings.logo_url || `${siteUrl}/favicon.svg`, fromName, fromEmail: settings.system_email };
      const result = await sendInquiryNotifications({
        adminRecipient: settings.system_email,
        customerRecipient: email,
        smtpHost: settings.smtp_host,
        sendAdmin: async () => {
          const adminHtml = await renderTemplate("contact-admin", template);
          return transporter.sendMail({ from: { name: fromName, address: settings.system_email }, to: settings.system_email, replyTo: email, subject: inquirySubject(quoteItems.length, false), html: adminHtml, text });
        },
        persistAdmin: async (reference) => {
          const { error } = await supabase.from("contact_messages").update({
            notification_status: "admin_sent", ...reference,
          }).eq("request_id", requestId);
          if (error) throw error;
        },
        sendCustomer: async () => {
          const userHtml = await renderTemplate("contact-user", template);
          return transporter.sendMail({ from: { name: fromName, address: settings.system_email }, to: email, replyTo: settings.reply_to || settings.system_email, subject: "Gaur Marble & Granite: inquiry received", html: userHtml, text: "We received your inquiry.\n\nThank you for contacting Gaur Marble & Granite through our website. Our team will review your request and get back to you.\n\nIf you would like to add any information, simply reply to this email. If you did not submit an inquiry, you can ignore this message.\n\nRegards,\nGaur Marble & Granite" });
        },
        warn: () => console.warn("Inquiry stored; notification delivery or reference recording incomplete"),
      });
      notificationStatus = result.notification_status;
      notificationReference = result.reference;
    } catch {
      // Avoid logging credentials, personal data or raw SMTP/provider errors.
      console.warn("Inquiry stored; notification delivery incomplete");
    }
    try {
      const { error: statusError } = await supabase.from("contact_messages").update({ notification_status: notificationStatus, ...(notificationReference ?? {}) }).eq("request_id", requestId);
      if (statusError) console.warn("Inquiry stored; notification state update failed");
    } catch { console.warn("Inquiry stored; notification state update unavailable"); }
    await whatsappAlert; // independent of SMTP; always resolves, no automatic retry
    return NextResponse.json({ success: true });
  } catch {
    console.warn("Inquiry request failed before safe storage");
    return NextResponse.json({ error: "Unable to submit right now. Please retry or contact us by phone." }, { status: 503 });
  }
}
