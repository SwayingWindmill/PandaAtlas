-- Venue news fanout resolves followers by institution_id in engagement.venue_follows.
-- CONCURRENTLY cannot run inside the transaction supabase db push uses; the table is small so
-- the share lock is brief.

begin;

create index if not exists idx_engagement_venue_follows_institution
  on engagement.venue_follows (institution_id, account_id);

commit;
