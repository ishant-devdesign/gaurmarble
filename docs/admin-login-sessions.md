# Admin login sessions: rollout, privacy and revocation

This feature is independent of adding/removing administrator accounts. It uses the existing allowlist and Supabase Auth. No owner email has been guessed and no production SQL has been applied.

## Coordinated release
1. Verify metadata only: Supabase `auth.sessions` has `id` UUID, `user_id` UUID, `created_at` timestamp; `auth.users.id` UUID; `admin_emails.email` unique. Back up the project.
2. Apply additive inquiry/notification/session migrations `01_inquiry_columns.sql`, `04_notification_thread.sql`, `05_admin_sessions_additive.sql` (review actual migration filenames in integrated branch). Ensure secure matching `SUPABASE_SERVICE_ROLE_KEY` exists in production hosting; never expose it.
3. Deploy the reviewed code with verified JWT session guard. Existing authenticated admins automatically enroll when next navigating to a protected page, calling an admin API or heartbeat. Enrollment uses actual Auth session ownership and database allowlist, not an untrusted cookie claim.
4. After confirming real authorized login and enrollment, apply `02_security_cutover.sql` if not already applied, then `06_session_policy_activation.sql` to require an active enrolled session across direct RLS and storage writes. Never activate before deploying server enrollment.
5. Owner designation is a separate owner-authorized step. Verify the exact email against existing allowlist using the SQL editor, then run parameterized or manually reviewed SQL:
   ```sql
   -- Replace placeholder ONLY after the project owner identifies their own existing allowlisted account.
   insert into public.admin_owners(email)
   select email from public.admin_emails where lower(email)=lower('<verified owner email>')
   on conflict do nothing;
   ```
   Require exactly one existing allowlisted email. Empty owner table is safe: all administrators manage only their own devices. No UI can grant/revoke owner role or remove allowlist accounts. Owner table references allowlist with ON DELETE RESTRICT, avoiding accidental deletion of designated owner. Owners cannot forcibly end another owner's session. Self-current end requires explicitly choosing “Sign out here” and does not affect other devices.
6. Configure an owner-authorized daily retention job calling `public.gaur_cleanup_admin_sessions()`. Supabase Cron (pg_cron), when enabled, can run:
   ```sql
   select cron.schedule('gaur-admin-session-retention','25 3 * * *',$$select public.gaur_cleanup_admin_sessions();$$);
   ```
   Confirm the job exists and runs successfully. Do not claim scheduled retention until it is configured and verified. The app also triggers cleanup when a privileged session list is opened. Ended device records purge after 30 days. Bare revocation tombstones (session UUID and timestamp only, no IP/email/device/geo) remain while the underlying Auth session exists, preventing reenrollment after purging device history. Once underlying Auth session is gone the tombstone can be removed safely.
7. Validate real login/owner visibility with consenting test users, direct protected PostgREST and storage denied after app revocation even while JWT remains unexpired, and local session sign-out. Test old and new devices independently. Never use real customer data for tests.

## Privacy and security
- Session ID from verified Supabase Auth JWT and verified user; no access token, refresh token, raw user-agent, password or exact coordinates are stored.
- Login timestamp from Auth session; coarse device/browser/OS derived from user-agent. First observed public IP and approximate city, region, country are recorded using trusted Vercel platform headers only (Vercel request headers: https://vercel.com/docs/headers/request-headers). No location outside trusted Vercel deployment; no geolocation service calls; VPN/proxy may change values.
- Dashboard lists up to 200 latest sessions by last-active; one regular admin sees own user ID only; owner sees all. Private session endpoint no-store. RLS and grants forbid ordinary direct mutation. The database function rechecks actor's active allowlisted Auth session and role before revocation.
- Remote **app access** revocation blocks new protected server and RLS requests immediately. It does not claim Supabase refresh tokens are invalidated remotely or cancel an already-running request; issued JWTs may still exist until Auth expiry. Browser heartbeat checks every 30 seconds while visible, on focus, and reconnect. An ended device clears its local Auth session and returns to login as soon as it checks. Existing public catalogue reads remain public by design.
- Local signout uses Supabase `scope: "local"` (not global), plus database app-session termination. If the network is unavailable, signout attempts cannot guarantee remote invalidation; next authenticated request still checks Auth/server state.
- An API verification outage fails closed, with a reconnect screen. Roll back application and RLS only through a coordinated secure change; never reintroduce anonymous database access. If activation fails before commit, rollback is automatic. If an unexpected post-activation issue affects existing users, repair the enrollment path or narrow policy; disabling the active session guard reopens revoked JWT access and is not a safe default.
