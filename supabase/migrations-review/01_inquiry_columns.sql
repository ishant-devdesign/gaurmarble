-- Stage 1: additive only. Does NOT close existing exposure.
-- Run after confirming the exact production project and backup. No data deletion.
begin;
set local lock_timeout = '5s';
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
