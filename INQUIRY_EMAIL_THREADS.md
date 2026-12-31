# Inquiry email notification references

Apply the additive migration `supabase/migrations-review/04_notification_thread.sql` to the confirmed production project **before** deploying this code. It adds nullable Message-ID and mailbox-provider columns to existing contact_messages, with no deletion or historical backfill. The previous security cutover and authenticated inbox protections remain required. No production mail credentials are changed.

The existing inquiry is stored before email. The server sends its admin message to the configured system mailbox and checks that SMTP accepted that intended recipient. The actual admin notification Message-ID, when valid, and inferred provider are written before sending the customer acknowledgement. A partial acknowledgement failure retains the accepted notification ID and displays the admin-sent status. A failed initial reference update is retried in the final state update. SMTP acceptance does not prove inbox delivery, nor does it guarantee provider-side Message-ID preservation. Legacy or rejected notifications can have no exact ID.

- Gmail: opens an exact RFC822 Message-ID search as supported by the Gmail search operator (Google's search operators guide: https://support.google.com/mail/answer/7190). When current settings indicate Gmail, an account-email hint selects that account instead of assuming a fixed browser account index (verified in a multi-account browser). This is not a recorded historical address; switch to the original mailbox if settings changed. Sign in to the receiving system mailbox; only Gmail can resolve the message into an actual conversation. The search may produce no result if the message was filtered, deleted, not delivered, or rewritten.
- Zoho, Yahoo and Outlook: open the known mailbox homepage and offer copying the actual Message-ID and expected subject; no undocumented thread URL is invented. For unknown providers use the usual mail client and copy the available reference.
- Old existing rows use the *current* system mailbox settings only as a clearly labeled fallback (historical mailbox is not known). Legacy subject is the original application's subject convention, not proof of notification delivery.
- Compose new reply deliberately opens a fresh message in the default client with no auto-send. It does not claim to open or reply within the existing thread.

All links are fixed allowlisted HTTPS providers or a safely encoded mailto address. Only the authenticated admin inbox reads these reference columns. No customer email, inquiry message or other personal details are automatically inserted in a webmail URL. The RFC822 ID is used only when the user chooses Gmail search. No SMTP password or duplicate email body is stored.

## Local regression

`node --test tests/notification-thread.test.mjs` covers provider links, validation, simulated SMTP acceptance, correct persistence order, partial failure, failed initial persistence retry and missing IDs.

For a production-style integration build configured with the loopback Supabase URL (fixture keys only), run `node --test tests/inquiry-thread-integration.test.mjs` separately. Its mock SMTP and mock database servers bind only local loopback and never send real email.
