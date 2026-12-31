"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Copy, Mail } from "lucide-react";
import { useAlert } from "@/components/ui/AlertProvider";
import { inquirySubject, mailboxProvider, newReplyLink, normalizeMessageId, notificationThreadLink } from "@/lib/email/notification-thread";

type Props = {
  email: string;
  name: string;
  quoteCount: number;
  status?: string | null;
  messageId?: string | null;
  provider?: string | null;
};
const button = "inline-flex items-center gap-2 rounded-full border border-badge-border bg-white px-3 py-2 text-sm font-medium hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-accent";

export default function NotificationMailActions({ email, name, quoteCount, status, messageId, provider }: Props) {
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
  const link = notificationThreadLink(knownProvider, id,accountHint);
  const hasNotification = status === "sent" || status === "admin_sent";
  const failed = status === "failed" || status === "pending";
  const newReply = newReplyLink(email);
  const subject = inquirySubject(quoteCount, !status, name);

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
        The notification was accepted by the mail server. Open the receiving system mailbox to find it and reply there. Check the correct signed-in account; provider filters, delivery or deletion may mean it is not visible.
      </p> : failed ? <p className="text-sm text-neutral-700">
        No accepted email reference is recorded. The inquiry is safely saved here; an original email thread may not exist.
      </p> : <p className="text-sm text-neutral-700">
        No exact Message-ID is available for this inquiry. Search your mailbox by the expected subject or customer yourself; an older notification might not exist.
      </p>}
      {link && !link.exactSearch && id && <p className="text-xs text-neutral-600">This provider does not have a verified exact-thread web link. Open its mailbox and search for the notification using the copied reference or subject.</p>}
      {!provider && link && <p className="text-xs text-neutral-600">Mailbox link uses the current system settings, not a verified historical mailbox.</p>}
      {knownProvider==="gmail"&&accountHint&&<p className="text-xs text-neutral-600">Gmail opens the configured mailbox <strong>{accountHint}</strong>. If the sending mailbox was changed since this inquiry, switch to the original account.</p>}
      {!link && <p className="text-xs text-neutral-600">No known webmail link is configured; use your normal mail application and search for the notification.</p>}
      <div className="flex flex-wrap gap-2">
        {link && <a href={link.url} target="_blank" rel="noopener noreferrer" className={button}><ArrowUpRight size={16} /> {link.name}</a>}
        {id && <button type="button" className={button} onClick={()=>void copy(id,"Message-ID")}><Copy size={15} /> Copy Message-ID</button>}
        {!failed && <button type="button" className={button} onClick={()=>void copy(subject,"Email subject")}><Copy size={15} /> Copy {status ? "subject" : "expected subject"}</button>}
        {newReply && <a href={newReply} className={button}><Mail size={15} /> Compose new reply</a>}
      </div>
      {id && <details className="text-xs text-neutral-600">
        <summary className="cursor-pointer">Message-ID reference</summary>
        <code className="break-all select-all block mt-2">{id}</code>
      </details>}
      {!failed && <details className="text-xs text-neutral-600"><summary className="cursor-pointer">Expected email subject</summary><p className="mt-2 break-words select-all">{subject}</p></details>}
      <p className="text-xs text-neutral-600">Compose new reply opens a fresh message in your default mail app; it does not open or send an existing thread.</p>
    </section>
  );
}
