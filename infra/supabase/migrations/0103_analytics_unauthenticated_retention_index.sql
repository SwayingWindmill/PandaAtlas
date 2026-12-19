-- Partial index for bounded 90-day retention cleanup of unauthenticated analytics events.
-- CONCURRENTLY cannot run inside the transaction supabase db push uses; the table is small so
-- the share lock is brief.

begin;

create index if not exists idx_engagement_analytics_events_unauth_received
  on engagement.analytics_events (received_at)
  where account_id is null;

commit;
