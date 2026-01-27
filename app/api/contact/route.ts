// app/api/contact/route.ts
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { renderTemplate } from "@/lib/email/templates";

export async function POST(req: Request) {
  try {
    const { name, email, phone, message } = await req.json();

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();

    // 1) Save message to DB
    const { error: insertError } = await supabase
      .from("contact_messages")
      .insert({ name, email, phone, message, status: "new" });

    if (insertError) {
      console.error("DB insert error:", insertError);
      throw new Error("Failed to save contact message");
    }

    // 2) Load system settings
    const { data: settings, error: settingsError } = await supabase
      .from("system_settings")
      .select("*")
      .limit(1)
      .single();

    if (settingsError || !settings?.system_email) {
      console.error("Missing system email settings", settingsError);
      throw new Error("Email system not configured");
    }

    // 3) Create transporter
    const transporter = nodemailer.createTransport({
      host: settings.smtp_host || "smtp.gmail.com",
      port: settings.smtp_port || 587,
      secure: !!settings.smtp_secure,
      auth: {
        user: settings.system_email,
        pass: settings.email_app_password,
      },
    });

    // sanitize/prepare message HTML
    const messageHtml = (message || "").replace(/\r?\n/g, "<br/>");

    // supply logo and siteUrl from settings or defaults
    const siteUrl = settings.site_url || "https://gaur-marble.vercel.app";
    const logo = settings.logo_url || `${siteUrl}/logo.png`;
    const fromName = settings.from_name || "Gaur Marble & Granite";

    // render templates
    const adminHtml = await renderTemplate("contact-admin", {
      name,
      email,
      phone,
      messageHtml,
      siteUrl,
      logo,
      fromName,
      fromEmail: settings.system_email,
    });

    const userHtml = await renderTemplate("contact-user", {
      name,
      email,
      phone,
      messageHtml,
      siteUrl,
      logo,
      fromName,
      fromEmail: settings.system_email,
    });

    // 4) Send admin notification
    await transporter.sendMail({
      from: `"${fromName}" <${settings.system_email}>`,
      to: settings.system_email,
      replyTo: email,
      subject: `New Contact Message from ${name}`,
      html: adminHtml,
    });

    // 5) Send user confirmation
    await transporter.sendMail({
      from: `"${fromName}" <${settings.system_email}>`,
      to: email,
      replyTo: settings.reply_to || settings.system_email,
      subject: "We received your message",
      html: userHtml,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Contact API error:", err);
    return NextResponse.json(
      { error: "Failed to submit contact form" },
      { status: 500 },
    );
  }
}
