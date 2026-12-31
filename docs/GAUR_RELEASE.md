# Gaur Marble & Granite — release checklist

## Review and deployment order

This release includes the previously tested mobile editor, catalogue shortlist, inquiry UX and admin motion changes, then public SEO pages, Stone Guides, and the editorial admin. It does not change existing catalogue records, Gmail credentials, account ownership, or currently deployed database security policies until explicitly approved.

1. Confirm the target production project is the existing Gaur Marble database. Take an authorised snapshot or backup before applying changes. Verify catalogue counts and existing published photos.
2. Apply the additive and access-hardening migrations after review, in order: `09_guides.sql` (protected guide table and verified save RPC), `10_seed_guides.sql` (five original guides, insert-only), `12_guide_media.sql` (separate guide image bucket), and `13_mail_settings_hardening.sql` (owner-only SMTP settings updates, explicitly restricted safe SMTP endpoints). Migration 13 does not change existing mail settings or credentials; it changes access privileges, so apply it alongside the matching server release. Do not re-run destructive rollback scripts. `11_web_photo_lookup_quota.sql` is optional and is required only before any Google web-photo lookup is enabled; it may be separately reviewed. Confirm all migrations succeeded before deploying the editor.
3. Leave `GAUR_WEB_PHOTO_LOOKUP` disabled and `GOOGLE_CLOUD_VISION_API_KEY` unset until the owner deliberately chooses to enable and configure Google Cloud Vision. No paid calls or Google account changes are needed for local photo assist, blog content, or SEO.
4. Merge the exact tested release PR only after owner approval and green Vercel preview. Verify production deployment commit and public routes.

## Production verification (no customer data in QA)

- Homepage, Catalogue, Legacy, Contact, Stone Guides, all published individual stone/guide URLs return 200. Check the realtime catalogue totals rather than hard-coding old counts. Draft guide/stone URLs and unauthorised admin APIs must not expose records.
- Check canonical URLs, robots, sitemap, strict published-only public readers, Article and Product metadata. Submit the updated sitemap in Google Search Console after the production result is confirmed. Search indexing and ranking take time; there are no ranking guarantees.
- Use the mobile editor without writing fake entries to production. Confirm existing catalogue photo and required tags, keyboard navigation, and admin access. A new article image deliberately uploads to an approved public storage path before article publication; use owned images only.
- With the owner signed into the admin panel, run the saved SMTP connection check. It performs authentication only, with known TLS SMTP hosts; it does not send an email or change settings.
- Only after explicit permission, submit one clearly marked test inquiry using an owner-controlled test address, analytics declined. Confirm saved inquiry, admin mail acceptance, original message ID and receiving Gmail account, customer acknowledgement, and reply-to. Check the actual Gmail mailbox. A provider acceptance flag alone is not proof of inbox delivery.
- The WhatsApp share action prepares a reviewable message for a recipient selected by the admin. It does not send automatically.
- Keep the correct business Gmail account's two-step verification enabled. If the SMTP connection fails after account security changes, the owner may need a new app password; use only the saved secret setup flow and never paste secrets into chat.

## Privacy and local discovery

The contact mailbox was verified as `marblegaur@gmail.com`; the published telephone matches the public business listing. The locality and place link use the matching Faridabad Sector 21C listing. Exact street number, conflicting postal codes, current business hours and delivery coverage should be owner-confirmed before adding more detailed LocalBusiness metadata. No fabricated reviews, pricing, inventory guarantees, quarry origins or service areas.

The public privacy notice describes the site's current data flows, rather than guaranteeing legal compliance. The owner should review it against actual business retention and handling practices before publication. Analytics remains optional, excludes inquiry contents, and records only approved public paths/events. No actual Google Vision image request, external mail or WhatsApp send is performed during local QA.

## Validation

Run the production fixture build with the loopback Supabase endpoint and fixture-only keys, never production credentials. Run the SQL policy fixtures in a disposable PGlite database. Run browser fixtures sequentially when they share ports 54321/54322. The integration fixture tests assert actual server-rendered public HTML and verify mobile shortlist, draft exclusion and admin editor behavior. No real inquiry, OTP, database mutation, billing setup or remote upload is needed for these checks.
