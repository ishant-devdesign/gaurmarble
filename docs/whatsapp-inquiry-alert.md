# Optional staff WhatsApp inquiry alerts

**Off by default. No provider account, sender number, recipient number, template, token, or paid service is configured by this release.** Existing manual WhatsApp sharing and inquiry email continue independently. Do not use browser automation or an unofficial WhatsApp Web bridge for automated delivery.

The automatic route performs one attempt for a newly saved contact/quote inquiry, with the same name, email, phone, selected stones and project notes as the manual share. To avoid oversharing and exceeding the approved template limits, long fields are shortened with an ellipsis; the complete record stays in the private admin inbox at `https://gaurmarble.com/admin/messages`. No automatic message goes to the customer's phone. All automatic alerts go only to the one fixed, verified staff recipient. Customer-submitted content can be misleading: treat it as untrusted.

## Before enabling

1. Obtain the business owner's explicit authorisation for Meta WhatsApp Business Platform setup, billing, the intended staff recipient and data-sharing purpose. Verify the intended recipient's actual WhatsApp number in international E.164 format with that person; obtain and document their consent to receive these internal inquiry alerts. Do not infer a recipient from public contact information or customer input.
2. Set up the Gaur Marble WhatsApp Business account and the **business phone number ID** for its authorised sending number. Do not substitute the recipient number as the phone number ID. Create a least-privilege server token authorised to send messages through the chosen business account; store it as a production server secret, never in a public environment variable, source control, browser or chat.
3. Ask Meta to approve the following **positional, five-variable, body-only** template in the selected language. Verify the accepted template's exact text, placeholders, language and status in WhatsApp Manager before enabling. Template content/category approval is not guaranteed. If approval is denied, leave automation off and use manual sharing; don't bypass approval.

```text
Gaur Marble & Granite — Website inquiry
Name: {{1}}
Email: {{2}}
Phone: {{3}}
Selected stones: {{4}}
Project notes: {{5}}
Customer-provided details; verify before acting.
Full inquiry: https://gaurmarble.com/admin/messages
```

Use synthetic examples, not real customer data, for Meta's template submission. For example: Example Customer, example@example.invalid, Not provided, Sample Stone (#DEMO) — Quantity/size: 2 slabs, Sample project note. Body is limited conservatively to 1024 characters after interpolation; fields are one line with fixed caps. Do not alter the parameter order or introduce extra required components without updating and testing the code first.

4. Review the published privacy notice and applicable obligations for sharing inquiry data with your selected service provider and authorised employee, the recipient's device/account safeguards, opt-out procedure and access/retention controls. This notice discloses the potential internal WhatsApp alert. Do not enable it if customer disclosure, approvals, or recipient opt-in are incomplete. For additional data minimisation, prefer a separate approved summary-only template in a future change.
5. Review actual provider charges, template category and current destination-country rates; template sends may incur provider charges. The ten-attempt UTC-day cap limits attempts, not the total account's billing. Check the current Meta pricing guidance and configure billing limits/alerts on the business account before enabling. No provider charges are authorised by the code deployment alone. SMS fallback is not implemented: business SMS in India may require TRAI DLT sender/header and template registration and consent requirements, and a separate provider/account/charging review.
6. Review and apply `supabase/migrations-review/15_whatsapp_inquiry_alert.sql` to the correct project before enabling. It creates only the independent private claim/status and quota tables/functions; does not change or resend old inquiries. If absent, notification attempts fail closed and inquiries still save.

## Server environment variables

Configure only in the trusted production server environment. None should be prefixed `NEXT_PUBLIC_`.

| Variable | Purpose |
|---|---|
| `GAUR_WHATSAPP_ALERT_ENABLED` | `true` enables; unset or any other value is off. |
| `GAUR_WHATSAPP_ALERT_RECIPIENT` | Verified single staff recipient E.164, including `+` and country code. |
| `GAUR_WHATSAPP_RECIPIENT_VERIFIED` | Set `true` only once recipient identity/number and opt-in have been verified. |
| `GAUR_WHATSAPP_PHONE_NUMBER_ID` | Numeric Meta business phone number ID from the authorised sender's account. |
| `GAUR_WHATSAPP_ACCESS_TOKEN` | Private WhatsApp messaging access token. |
| `GAUR_WHATSAPP_GRAPH_VERSION` | An explicitly selected, supported Graph API version, formatted `vNN.0`; do not guess. |
| `GAUR_WHATSAPP_TEMPLATE_NAME` | Actual approved positional template name. |
| `GAUR_WHATSAPP_TEMPLATE_LANGUAGE` | Actual approved language code, e.g. `en_US` if approved in that locale. |
| `GAUR_WHATSAPP_TEMPLATE_APPROVED` | Set `true` only after matching the exact approved five-variable template. |

Leave `GAUR_WHATSAPP_ALERT_ENABLED` off until the migration, provider configuration, approvals and verification are all complete. Preview/test environments should leave it off. Once the owner separately authorises a live paid test, submit one synthetic inquiry through the normal website and confirm the intended recipient receives it. Do not send customer data as a test.

## Outcomes and limitations

`gaur_whatsapp_alerts` stores request ID, UTC day, state and timestamps only. Disabled/not attempted inquiries have no alert row; `skipped` is recorded when enabled but configuration is incomplete or the durable quota is exhausted. Ten attempted messages maximum per UTC day across all instances (including failures/unknown outcomes); an atomic reservation is made before each provider call. There is no retry queue or re-send control, even for a duplicate form submission or when the inquiry is deleted/recreated with the same request ID. A timeout, malformed success response or 5xx response records `unknown`: the provider may already have accepted the alert. If the process stops after claiming or its final status update is lost, `claimed` remains unresolved. Do not retry unresolved/failed records automatically. The private inbox remains authoritative. An API `accepted` status is **not** proof of recipient delivery; delivery webhooks are not included. Provider-side delivery retries may still occur as part of the provider's own template delivery process.

Operators may inspect statuses in the authorised Supabase SQL editor, e.g. `SELECT utc_day,status,count(*) FROM public.gaur_whatsapp_alerts GROUP BY utc_day,status ORDER BY utc_day DESC,status;` No public or authenticated-client privileges on ledger/quota. Service role can read status; only guarded service-role functions can claim/finish. Keep non-PII attempt tombstones to prevent duplicate sends. Disable the flag immediately upon recipient opt-out, cost concerns or provider problems.

## Official references

- [Meta WhatsApp Business Platform overview and template send example](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/)
- [Meta template approval and positional parameters](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/)
- [WhatsApp Business Messaging Policy](https://business.whatsapp.com/policy/)
- [WhatsApp Business Platform pricing](https://business.whatsapp.com/products/platform-pricing)
- [TRAI guidance for SMS senders and registration](https://www.trai.gov.in/advice-to-senders/)

The independent optional alert uses a four-second database deadline for each claim/finalization and a six-second provider request deadline. A reservation/finalization response lost after commit is kept ambiguous rather than retried. An alert failure never changes the existing email notification status or makes the visitor re-submit a saved inquiry.
