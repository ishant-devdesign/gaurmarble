// app/api/contact/route.ts
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const { name, email, phone, message } = await req.json();

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();

    /* ---------------------------------
       1️⃣ Save message to database
    ---------------------------------- */
    const { error: insertError } = await supabase
      .from("contact_messages")
      .insert({
        name,
        email,
        phone,
        message,
        status: "new",
      });

    if (insertError) {
      console.error("DB insert error:", insertError);
      throw new Error("Failed to save contact message");
    }

    /* ---------------------------------
       2️⃣ Load system email settings
    ---------------------------------- */
    const { data: settings, error: settingsError } = await supabase
      .from("system_settings")
      .select("*")
      .limit(1)
      .single();

    if (settingsError || !settings?.system_email) {
      console.error("Missing system email settings");
      throw new Error("Email system not configured");
    }

    /* ---------------------------------
       3️⃣ Create mail transporter
    ---------------------------------- */
    const transporter = nodemailer.createTransport({
      host: settings.smtp_host,
      port: settings.smtp_port,
      secure: settings.smtp_secure,
      auth: {
        user: settings.system_email,
        pass: settings.email_app_password,
      },
    });

    /* ---------------------------------
       4️⃣ Send ADMIN notification email
    ---------------------------------- */
    await transporter.sendMail({
      from: `"${settings.from_name}" <${settings.system_email}>`,
      to: settings.system_email,
      replyTo: email,
      subject: `New Contact Message from ${name}`,
      html: `
        <h3>New Contact Message</h3>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        ${phone ? `<p><strong>Phone:</strong> ${phone}</p>` : ""}
        <p><strong>Message:</strong></p>
        <p>${message.replace(/\n/g, "<br />")}</p>
      `,
    });

    /* ---------------------------------
       5️⃣ Send USER confirmation email
    ---------------------------------- */
    await transporter.sendMail({
      from: `"${settings.from_name}" <${settings.system_email}>`,
      to: email,
      replyTo: settings.reply_to || settings.system_email,
      subject: "We received your message",
      html: `
        <p>Hi ${name},</p>

        <p>Thank you for reaching out to <strong>${
          settings.from_name
        }</strong>.</p>

        <p>We have received your message and our team will get back to you shortly.</p>

        <hr />

        <p><strong>Your message:</strong></p>
        <p>${message.replace(/\n/g, "<br />")}</p>

        <br />
        <p>Warm regards,<br />
        ${settings.from_name}</p>
      `,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Contact API error:", err);
    return NextResponse.json(
      { error: "Failed to submit contact form" },
      { status: 500 }
    );
  }
}
