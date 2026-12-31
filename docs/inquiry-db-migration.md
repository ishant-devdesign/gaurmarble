# Gaur Marble inquiry and database hardening – deployment prerequisites

This plan is deliberately not applied by the application. Verify production schema, grants, policies, indexes, constraints, Realtime publication, functions and storage metadata first. Take an owner-authorized backup and stage in a separate environment. Never paste keys, SMTP passwords, customer inquiry rows or admin email addresses into a migration or logs.

## Required additive schema changes (review against actual schema)
```sql
begin;
alter table public.contact_messages
  add column if not exists request_id uuid,
  add column if not exists request_hash text,
  add column if not exists quote_items jsonb not null default '[]'::jsonb,
  add column if not exists notification_status text;
create unique index if not exists contact_messages_request_id_unique
  on public.contact_messages (request_id);
create index if not exists contact_messages_email_created_idx
  on public.contact_messages (email, created_at desc);
commit;
```
Preserves legacy rows with NULL request ID/hash and notification state. Before use, confirm no existing mismatched columns or duplicate request IDs. New submissions use a UUID plus SHA-256 payload fingerprint, snapshot selected published stones by verified IDs, and may be saved even when notification fails. Restrict admin data deletion to the existing business policy.

## Policy matrix (do not blindly replace existing policies)

| Surface | Anonymous | Signed-in non-admin | Allowlisted admin | Server-only role |
| --- | --- | --- | --- | --- |
| catalogue_entries | SELECT published only | SELECT published only | CRUD | lookup published |
| tags / tag_groups | SELECT public taxonomy | SELECT public taxonomy | CRUD | none needed |
| entry_tags | SELECT only relationships to published entries | same | CRUD | none needed |
| contact_messages | no direct access | no direct access | SELECT/UPDATE/DELETE; inbox operations | validated insert, idempotency, notification state |
| system_settings | no direct access | no direct access | SELECT/UPDATE per current admin settings | notification configuration |
| admin_emails | no direct access | self lookup only, no list | self lookup only unless management explicitly added | existence check only |
| storage.objects catalogue-images | access to intentionally public image URLs only; no direct mutation | same | upload/replace/remove catalogue objects | none needed |

Enable RLS on every relevant table after matching actual names/types and policy dependencies. Drop or restrict legacy permissive policies only after reviewing them (Postgres permissive policies combine with OR). Ensure admin predicate checks the authenticated verified email against the allowlist, without granting full admin_emails listing. Avoid recursion by a carefully scoped SECURITY DEFINER function with explicit empty search_path if needed; revoke PUBLIC execution, grant only required roles. Verify public and non-admin users cannot read draft/private records or relation rows, cannot insert/modify/delete catalogue or message data, cannot read SMTP or list allowlist. For authenticated allowlist, validate existing magic-link callback and admin page; verify settings and inventory update, realtime inbox, image replacement, archive/bin flow, and a rollback plan. Do not enable broad anonymous write as a shortcut for contact forms.

The public bucket intentionally serves stock images via existing public URLs. Those are inherently public even if a draft row's URL leaks; a private draft bucket or signed admin preview is a separate future migration. Do not change bucket privacy until application read paths and existing image URLs have been tested.

Server-only configuration requires a privileged Supabase key in `SUPABASE_SERVICE_ROLE_KEY`. Never use NEXT_PUBLIC_ prefix or client-rendered props. Stage with fake values, then owner securely configures matching production key in Vercel before deployment. Enable RLS only in a coordinated deployment; old deployed code uses anonymous database access to SMTP settings and inserts, which must no longer remain permitted. The new route does not silently fall back to an anonymous client.

Operational verification: exercise valid/invalid inquiries and duplicate request IDs with a controlled test backend, not real customer addresses. Confirm one row/one email workflow, SMTP-failure success with a visible inbox row, no duplicate resend on idempotent retry, public catalogue and tags still load, unauthorized admin mutations fail, and only admins see inquiries. Check email deliverability separately. The rate cap limits requests per normalized address; wider rate-limiting or Turnstile can be added with explicit configuration and privacy review.
