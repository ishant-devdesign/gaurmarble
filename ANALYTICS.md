# Gaur Marble & Granite: analytics and search

## Production configuration

- Official site: https://gaurmarble.com (not the Vercel alias).
- GA4 property Gaur Marble & Granite: 491240298, web stream 11291056471, measurement ID G-05S278BV47. Reporting timezone India, currency INR.
- Parent verified the Google Search Console property linked to this web stream.
- Before deployment, keep the automatic history pageviews, site search, form interactions, outbound clicks and other unnecessary Enhanced Measurement off (the application controls its pageviews and selected actions). Keep Google Signals and ads personalization off; use GA4 data redaction as defense in depth. Never use the test site as a real analytics source.

## Consent and events

Google Analytics is optional and defaults to off. Visitors can select Necessary only or Allow analytics, and reverse the choice at any time under Cookie settings in the footer. No tag loads before permission. The production origin is the only allowed host; only /, /catalogue and /legacy are measured, with manual pageviews and sanitized page URLs. No raw URL queries, referrers, names, emails, phone numbers, message text, item identifiers or other arbitrary text are sent as event parameters. Advertising storage and personalization are denied. An explicit opt-out disables collection and removes this site's GA cookies. Browser restrictions can prevent measurement.

- `generate_lead`: only when the backend genuinely accepts an inquiry; channel `contact_form`. Never count a click, validation failure, rejected request or bot honeypot as a lead. Mark as a GA4 key event counted once per actual event, without monetary default. The key event does not prove delivery to the inbox or a completed sale.
- `shortlist_add`: successful stone addition, only categorical `item_type: stone`. An item being removed or opened is not an addition.
- `contact_click`: actual activation of a contact channel (email, phone, WhatsApp) and finite placement. Intent only, not an inquiry or key event.

The helper `trackAnalytics` is a no-op without consent on the official public site and accepts only typed, finite parameters. The footer's published email and phone are now links; their actual destinations are never passed as event parameters. Contact form and shortlist instrumentation are integrated separately. Do not send customer details to GA, create fake traffic, or submit test inquiries without explicit approval. Local tests must intercept Google analytics and mail-contact requests.

## Search Console / SEO

The native sitemap is a strict allowlist of the three existing public pages, with accurate production canonicals and no fabricated modification dates. Robots blocks admin/API; noindex headers are also sent for those paths. Existing sitemap-0.xml redirects to the canonical sitemap. Product catalogue filters are client-side, and no separate product detail routes are invented. Use the three public URLs in GSC inspection and submit https://gaurmarble.com/sitemap.xml. Structured data only uses confirmed business name, homepage and publicly listed inquiry contacts. No store address, location, hours, ratings, shipping or testimonial assertions are added without verification.
