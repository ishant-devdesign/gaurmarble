# Free admin-app inquiry notifications

The automatic WhatsApp API path is disconnected from inquiry submission. The manual inquiry-summary and editable customer-reply drafts remain, with copy / open WhatsApp actions; humans select the recipient and send.

GMG Admin's browser push uses existing deployment infrastructure and the browser's Web Push service, with no provider subscription or per-message charge. Install the existing admin PWA on a phone (on iOS 16.4+ add it to the Home Screen and open it there), sign in, then select Enable alerts in Settings. Accept the OS/browser permission. Opt-in is tied to this login session; signing out/remote revocation stops future pushes. A fresh login may require re-enabling alerts. Each user can disable alerts for their current device. The first opt-in initializes VAPID signing keys in a server-only database table. Keep these keys private; do not expose the private key to clients. Only allowlisted browser push endpoints are accepted.

A successful new inquiry is durably saved before push. Duplicate requests do not send twice; max 50 alerts per rolling 24 hours and 20 opted-in sessions per alert prevent abuse. Existing email delivery and inquiry retention are independent of push failure. Notifications contain no customer name, email, phone, selected stones or content. Click opens the exact protected inquiry, subject to login and app unlock. Delivery depends on network, browser and OS settings; an offline, suspended, or permission-denied device may receive later or not at all.

## Release checklist
- Apply reviewed migration 17 before deploying this feature.
- Run focused SQL tests with GAUR_PGLITE_MODULE and the production-style API/browser fixtures without sending real messages.
- On a real authorized phone, enable push once and submit a labeled test inquiry; confirm a notification while the app is closed and open the correct inquiry. Disable/revoke the test session and verify it stops receiving notifications.
- Manual WhatsApp sharing doesn't use a paid service; the old optional WhatsApp API sender is not invoked.
