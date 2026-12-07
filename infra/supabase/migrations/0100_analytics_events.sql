-- Product analytics events (#963). The app sends them only after the fan accepts the privacy
-- notice. install_id is a random id the app makes on first launch, never a hardware id;
-- account_id is set once the install signs in. properties holds ids and enum values only:
-- the API allow-lists each event's keys and rejects free text.

begin;

create table if not exists engagement.analytics_events (
  event_id uuid not null,
  install_id uuid not null,
  account_id uuid references identity.accounts(account_id) on delete restrict,
  name text not null,
  properties jsonb not null default '{}'::jsonb,
  platform text not null,
  app_version text not null,
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  constraint engagement_analytics_events_pkey primary key (event_id),
  constraint engagement_analytics_events_name check (name ~ '^[a-z][a-z_]{0,39}$'),
  constraint engagement_analytics_events_platform check (platform in ('ios', 'android', 'web')),
  constraint engagement_analytics_events_properties check (jsonb_typeof(properties) = 'object')
);

create index if not exists idx_engagement_analytics_events_name_occurred
  on engagement.analytics_events (name, occurred_at);
create index if not exists idx_engagement_analytics_events_install_occurred
  on engagement.analytics_events (install_id, occurred_at);
create index if not exists idx_engagement_analytics_events_account
  on engagement.analytics_events (account_id)
  where account_id is not null;

revoke all on engagement.analytics_events from public;

do $roles$
declare role_name text;
begin
  foreach role_name in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = role_name) then
      execute format('revoke all on engagement.analytics_events from %I', role_name);
    end if;
  end loop;
end
$roles$;

grant select, insert, update, delete on engagement.analytics_events to zhipanda_app;

commit;
