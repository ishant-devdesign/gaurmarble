-- Additive inquiry mail reference. Apply before deploying the new API.
-- Existing inquiries remain untouched; no credentials or duplicate email bodies.
begin;
set local lock_timeout = '5s';
alter table public.contact_messages
  add column if not exists notification_message_id text,
  add column if not exists notification_mailbox_provider text;
commit;
