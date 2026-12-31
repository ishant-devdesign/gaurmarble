"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Copy, Mail } from "lucide-react";
import { useAlert } from "@/components/ui/AlertProvider";
import { inquirySubject, mailboxProvider, newReplyLink, normalizeMessageId, notificationThreadLink } from "@/lib/email/notification-thread";

type Props = {
  inquiryId: string;
  email: string;
  name: string;
  quoteCount: number;
  status?: string | null;
  messageId?: string | null;
  provider?: string | null;
  createdAt?: string | null;
};
const button = "inline-flex items-center gap-2 rounded-full border border-badge-border bg-white px-3 py-2 text-sm font-medium hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-accent";

export default function NotificationMailActions({ inquiryId, email, name, quoteCount, status, messageId, provider, createdAt }: Props) {
  const showAlert = useAlert();
  const [currentMailbox, setCurrentMailbox] = useState<{provider:string;address:string}|null>(null);
  useEffect(() => {
    const abort = new AbortController();
    // Legacy rows have no historical provider. Use the current setting only as
    // an explicitly labeled fallback; never request or expose mail credentials.
    void fetch("/api/admin/settings/get", { signal: abort.signal, cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!abort.signal.aborted && data?.settings) setCurrentMailbox({provider:mailboxProvider(data.settings.smtp_host,data.settings.system_email),address:typeof data.settings.system_email==="string"?data.settings.system_email:""});
      }).catch(() => {});
    return () => abort.abort();
  }, [provider]);
  const id = normalizeMessageId(messageId);
  const knownProvider = provider ?? currentMailbox?.provider;
  const accountHint=currentMailbox?.provider===knownProvider?currentMailbox?.address:undefined;
  const hasNotification = status === "sent" || status === "admin_sent";
  const failed = status === "failed" || status === "pending";
  const directReply = knownProvider==="gmail"&&id&&hasNotification;
  const newReply = newReplyLink(email);
  const subject = inquirySubject(quoteCount, !status, name);
  const link = notificationThreadLink(knownProvider, id, accountHint, {subject,customerEmail:email,createdAt});

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showAlert(label + " copied","success");
    } catch { showAlert("Clipboard unavailable. Select the visible reference or subject to copy it manually.","error"); }
  }
  return (
    <section aria-label="Original email notification" className="rounded-2xl bg-input-background p-4 space-y-3">
      <h3 className="font-medium text-lg flex gap-2 items-center"><Mail size={18} /> Email conversation</h3>
      {id && hasNotification ? <p className="text-sm text-neutral-700">
        The notification was accepted by the mail server. Reply in Gmail opens the original conversation when found, or searches for the exact notification if it cannot be resolved. No message is sent automatically.
      </p> : failed ? <p className="text-sm text-neutral-700">
        No accepted email reference is recorded. The inquiry is safely saved here; an original email thread may not exist.
      </p> : <p className="text-sm text-neutral-700">
        No exact Message-ID is available for this inquiry. Find inquiry in Gmail searches the expected subject, customer and date. An older notification might not exist. Confirm the match before replying.
      </p>}
      {link && !link.exactSearch && id && knownProvider!=="gmail" && <p className="text-xs text-neutral-600">This provider does not have a verified exact-thread web link. Open its mailbox and search for the notification using the copied reference or subject.</p>}
      {!provider && link && <p className="text-xs text-neutral-600">Mailbox link uses the current system settings, not a verified historical mailbox.</p>}
      {knownProvider==="gmail"&&accountHint&&<p className="text-xs text-neutral-600">Gmail opens the configured mailbox <strong>{accountHint}</strong>. If the sending mailbox was changed since this inquiry, switch to the original account.</p>}
      {!link && <p className="text-xs text-neutral-600">No known webmail link is configured; use your normal mail application and search for the notification.</p>}
      <div className="flex flex-wrap gap-2">
        {directReply && <a href={`/api/admin/messages/gmail-thread?id=${encodeURIComponent(inquiryId)}`} target="_blank" rel="noopener noreferrer" className={button+" !bg-black !text-white hover:!bg-neutral-800"}><Mail size={16}/> Reply in Gmail</a>}
        {link && <a href={link.url} target="_blank" rel="noopener noreferrer" className={button}><ArrowUpRight size={16} /> {link.name}</a>}
        {id && <button type="button" className={button} onClick={()=>void copy(id,"Message-ID")}><Copy size={15} /> Copy Message-ID</button>}
        {!failed && <button type="button" className={button} onClick={()=>void copy(subject,"Email subject")}><Copy size={15} /> Copy {status ? "subject" : "expected subject"}</button>}
        {!directReply && newReply && <a href={newReply} className={button}><Mail size={15} /> Compose new email</a>}
      </div>
      {id && <details className="text-xs text-neutral-600">
        <summary className="cursor-pointer">Message-ID reference</summary>
        <code className="break-all select-all block mt-2">{id}</code>
      </details>}
      {!failed && <details className="text-xs text-neutral-600"><summary className="cursor-pointer">Expected email subject</summary><p className="mt-2 break-words select-all">{subject}</p></details>}
      {!directReply&&<p className="text-xs text-neutral-600">Compose new email is a separate fallback. It opens a fresh message in your default mail app, not an existing thread.</p>}
    </section>
  );
}
