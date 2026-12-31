# Guide Studio (private admin / public guides)

## Rollout
1. Take a database backup and verify the existing verified admin-session migration (05, 06; retention and settings protection as appropriate).
2. Apply **09_guides.sql** on the intended Supabase project, review grants and RLS, and run the guide policy test in a non-production fixture. It creates a new table and service-only write RPC; it does not change legacy rows.
3. Apply **10_seed_guides.sql** for the five initial public articles. Existing slugs are not overwritten. A successful empty published list must not fall back to seeds, so unpublishing actually hides an article. Existing public site build can run before this migration; it only falls back to static articles if the table is absent.
4. Apply the separately reviewed **12_guide_media.sql** before enabling article image uploads. The web photo quota migration 11 is independent. Public image storage differs from private draft text: uploaded normalized images are public by URL immediately, even before publication.
5. Deploy the integrated app and test sign-in, draft creation, preview, published list and article, unpublication and sitemap on the intended deployment. Do not reveal the service-role key, and never apply these migrations automatically to production.

No live migration, upload, deployment, or public publication is performed by these changes.

## Editor
Open **Admin → Guides → New guide**. A draft needs a title and URL slug; it may contain unfinished sections. Add or rearrange plain-text, heading, list/checklist, quote, callout, divider, table, accordion, two columns, image, gallery, link, metric, timeline, stepper and video blocks using the native block controls. Preview in full or phone width. HTML/code isn't supported. Add an optional cover photo, external HTTPS or site links, source references and related guide slugs.

Save a draft to keep the content private. **Publish** and **Save live changes** require an explicit confirmation. A previously published URL cannot be renamed, including after unpublish. **Unpublish** removes the saved article from the public view, preserving its content as a draft; unsaved edits are discarded only after the displayed confirmation. Revision checking rejects stale writes from a second tab. No permanent guide-deletion action is provided.

Images can be selected from already published catalogue records, local approved assets, or previously uploaded normalized guide images. Always review permissions and alt text. A catalogue image may disappear if the underlying catalogue photo is replaced/deleted; use a separate uploaded guide image when a durable article asset is needed. Guide image uploads are explicitly consented, normalized, retained, and not deleted automatically; a discarded draft can leave its own approved public image in the library.

Video blocks only accept approved site videos or the exact public MP4/WebM objects in the existing owned catalogue storage bucket, verified via Storage metadata; no YouTube/third-party embeds, HTML, network proxy, or new video uploads. There are no bundled sample videos yet. Include a descriptive title and meaningful caption/text alternative; ensure captions are present in video material where needed.

## Security and limitations
- Anonymous/ordinary authenticated users see published rows only; verified active administrators may read drafts. Direct table mutations are denied even to authenticated administrators and service role. Service-role-only RPC rechecks the verified admin session and revocation state and updates atomically with an expected saved timestamp.
- Server validates exact block types, field lengths/counts, total document/body size, URLs and approved existing image/video paths. Preview and public renderer use text nodes, not injected HTML. Non-HTTPS external links, arbitrary image/video hosts, malformed local paths and unsupported blocks fail validation.
- App-level save validates full content; the additive SQL migration also constrains basic shape, publication completeness, slug uniqueness, and known block types. No public draft preview endpoint.
- Admin API no-store responses and current route revalidation keep ordinary navigation fresh. No scheduled publication or permanent deletion in this version.
