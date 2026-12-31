/** The origin of the receiving mailbox, not a mail transport credential. */
export type MailProvider = "gmail" | "yahoo" | "zoho" | "zoho_in" | "outlook" | "outlook_work" | "custom";
export type NotificationReference = {
  notification_message_id: string | null;
  notification_mailbox_provider: MailProvider;
};

const MAILBOXES = {
  gmail: { name: "Gmail", url: "https://mail.google.com/mail/" },
  yahoo: { name: "Yahoo Mail", url: "https://mail.yahoo.com/" },
  zoho: { name: "Zoho Mail", url: "https://mail.zoho.com/" },
  zoho_in: { name: "Zoho Mail", url: "https://mail.zoho.in/" },
  outlook: { name: "Outlook", url: "https://outlook.live.com/mail/" },
  outlook_work: { name: "Outlook", url: "https://outlook.office.com/mail/" },
} as const;

export function mailboxProvider(host?: string | null, address?: string | null): MailProvider {
  const domain = address?.trim().toLowerCase().split("@").at(-1) ?? "";
  const smtp = host?.trim().toLowerCase().replace(/\.$/, "") || "smtp.gmail.com";
  // Public email domains identify receiving mailboxes even with a relay.
  if (["gmail.com", "googlemail.com"].includes(domain)) return "gmail";
  if (["yahoo.com", "yahoo.co.in", "yahoo.in", "ymail.com", "rocketmail.com"].includes(domain)) return "yahoo";
  if (["outlook.com", "hotmail.com", "live.com"].includes(domain)) return "outlook";
  if (domain === "zoho.in" || domain === "zohomail.in") return "zoho_in";
  if (domain === "zoho.com" || domain === "zohomail.com") return "zoho";
  // Same configured account is the sending and receiving mailbox. For custom
  // domains only infer a known provider from an exact approved SMTP hostname.
  if (["smtp.gmail.com","smtp-relay.gmail.com"].includes(smtp)) return "gmail";
  if (["smtp.mail.yahoo.com","smtp.mail.yahoo.co.in"].includes(smtp)) return "yahoo";
  if (["smtp.zoho.in","smtppro.zoho.in"].includes(smtp)) return "zoho_in";
  if (["smtp.zoho.com","smtppro.zoho.com","smtp.zoho.eu","smtppro.zoho.eu"].includes(smtp)) return "zoho";
  if (smtp === "smtp.office365.com") return "outlook_work";
  if (smtp === "smtp-mail.outlook.com") return "outlook";
  return "custom";
}

/** Accept a conservative RFC-style Message-ID only, with or without brackets. */
export function normalizeMessageId(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 512) return null;
  const trimmed = value.trim();
  const bare = trimmed.startsWith("<") && trimmed.endsWith(">") ? trimmed.slice(1,-1) : trimmed;
  // No whitespace, CR/LF, URL separators, or query operators.
  if (!/^[A-Za-z0-9.!#$%&'*+\-=^_`{|}~]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(bare)) return null;
  return `<${bare}>`;
}

export function mailboxHome(provider: unknown): { name: string; url: string } | null {
  if (typeof provider !== "string" || !Object.hasOwn(MAILBOXES,provider)) return null;
  return MAILBOXES[provider as keyof typeof MAILBOXES];
}

type MailboxSearch = { subject: string; customerEmail: string; createdAt?: string | null; };
function legacyGmailQuery(fallback: MailboxSearch): string | null {
  if (!newReplyLink(fallback.customerEmail)) return null;
  // The legacy notice is sent from the system mailbox to itself; the customer
  // may appear only in its reply-to heading or HTML body, not in From.
  const subject=fallback.subject.replace(/["\\{}]/g," ").replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,150);
  if(!subject)return null;
  let query=`subject:"${subject}" "${fallback.customerEmail}"`;
  const sent=new Date(fallback.createdAt??"");
  if(Number.isFinite(sent.valueOf())) {
    // Wider than one local calendar day to cover timezone and delivery lag.
    const date=(delta:number)=>new Date(sent.valueOf()+delta*86400000).toISOString().slice(0,10).replace(/-/g,"/");
    query+=` after:${date(-1)} before:${date(3)}`;
  }
  return query;
}
export function notificationThreadLink(provider: unknown, messageId: unknown, mailboxAddress?: unknown, fallback?: MailboxSearch) {
  const mailbox = mailboxHome(provider);
  if (!mailbox) return null;
  const normalized = normalizeMessageId(messageId);
  const target=new URL(mailbox.url);
  // Gmail account indices vary per browser. An account email hint was verified
  // with a signed-in multi-account Gmail session; never hard-code an index.
  if(provider==="gmail"&&typeof mailboxAddress==="string"&&newReplyLink(mailboxAddress))target.searchParams.set("authuser",mailboxAddress);
  if (provider === "gmail" && normalized) {
    // Gmail supports rfc822msgid as a search operator. The matching
    // receiving mailbox may require account selection; this isn't an
    // undocumented direct thread-ID or proof of inbox delivery.
    return { name: "Search for notification in Gmail", url: target.toString() + "#search/" + encodeURIComponent("rfc822msgid:" + normalized.slice(1,-1)), exactSearch: true };
  }
  if (provider === "gmail" && fallback) {
    const query=legacyGmailQuery(fallback);
    if(query)return {name:"Find inquiry in Gmail",url:target.toString()+"#search/"+encodeURIComponent(query),exactSearch:false};
  }
  return { name: "Open " + mailbox.name, url: target.toString(), exactSearch: false };
}

export function inquirySubject(quoteCount: number, legacy: boolean, name = "") {
  return legacy ? `New Contact Message from ${name.replace(/[\r\n]/g," ").trim()}` : quoteCount > 0 ? "New stone quote inquiry" : "New contact inquiry";
}

/** Plain new message only; never inject a subject, body or mailto headers. */
export function newReplyLink(email: unknown): string | null {
  if (typeof email !== "string" || email.length > 254 || !/^[A-Za-z0-9.!#$%&'*+\-/=?^_`{|}~]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(email)) return null;
  return "mailto:" + encodeURIComponent(email).replace(/%40/g,"@");
}

type SmtpResult = { accepted?: unknown[]; messageId?: unknown };
export function smtpAccepted(info: SmtpResult, recipient: string) {
  const expected = recipient.trim().toLowerCase();
  return Array.isArray(info.accepted) && info.accepted.some(entry => {
    const address = typeof entry === "string" ? entry : entry && typeof entry === "object" && "address" in entry ? entry.address : null;
    return typeof address === "string" && address.trim().toLowerCase() === expected;
  });
}

/** Capture and durably attempt the admin notification reference before the
 * customer acknowledgement. A later customer SMTP error never erases it. */
export async function sendInquiryNotifications(options: {
  adminRecipient: string;
  customerRecipient: string;
  smtpHost?: string | null;
  sendAdmin: () => Promise<SmtpResult>;
  persistAdmin: (reference: NotificationReference) => Promise<void>;
  sendCustomer: () => Promise<SmtpResult>;
  warn: () => void;
}): Promise<{ notification_status: "failed" | "admin_sent" | "sent"; reference: NotificationReference | null }> {
  let reference: NotificationReference | null = null;
  let notification_status: "failed" | "admin_sent" | "sent" = "failed";
  try {
    const admin = await options.sendAdmin();
    if (!smtpAccepted(admin, options.adminRecipient)) throw new Error("Admin recipient not accepted");
    reference = {
      notification_message_id: normalizeMessageId(admin.messageId),
      notification_mailbox_provider: mailboxProvider(options.smtpHost, options.adminRecipient),
    };
    notification_status = "admin_sent";
    try { await options.persistAdmin(reference); } catch { options.warn(); /* final update retries reference */ }
    const customer = await options.sendCustomer();
    if (!smtpAccepted(customer,options.customerRecipient)) throw new Error("Customer recipient not accepted");
    notification_status = "sent";
  } catch {
    options.warn();
  }
  return { notification_status, reference };
}
