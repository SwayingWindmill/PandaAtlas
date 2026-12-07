-- Product metrics from engagement.analytics_events (#963). Read-only; run with psql against any
-- environment:  psql "$DATABASE_URL" -f infra/supabase/queries/product-metrics.sql
-- A "fan" is the account when the install has signed in, else the install. Days and weeks are
-- counted in Asia/Shanghai time.

-- 1. North star: fans per week who opened at least 3 different panda pages.
with views as (
  select
    coalesce(account_id::text, install_id::text) as fan,
    date_trunc('week', occurred_at at time zone 'Asia/Shanghai')::date as week,
    properties ->> 'slug' as slug
  from engagement.analytics_events
  where name = 'panda_view'
    and occurred_at >= now() - interval '12 weeks'
)
select week, count(*) as weekly_active_panda_fans
from (
  select fan, week
  from views
  group by fan, week
  having count(distinct slug) >= 3
) as fans
group by week
order by week;

-- 2. D1 / D7 / D30 retention by first-open day: the share of fans who opened the app again
-- exactly that many days later. Cohorts too young to measure show null.
with opens as (
  select distinct
    coalesce(account_id::text, install_id::text) as fan,
    (occurred_at at time zone 'Asia/Shanghai')::date as day
  from engagement.analytics_events
  where name = 'app_open'
),
cohorts as (
  select fan, min(day) as first_day from opens group by fan
),
returns as (
  select
    c.fan,
    c.first_day,
    bool_or(o.day = c.first_day + 1) as d1,
    bool_or(o.day = c.first_day + 7) as d7,
    bool_or(o.day = c.first_day + 30) as d30
  from cohorts c
  join opens o on o.fan = c.fan
  where c.first_day >= (now() at time zone 'Asia/Shanghai')::date - 60
  group by c.fan, c.first_day
)
select
  first_day,
  count(*) as fans,
  case when first_day + 1 < (now() at time zone 'Asia/Shanghai')::date
    then round(100.0 * count(*) filter (where d1) / count(*), 1) end as d1_pct,
  case when first_day + 7 < (now() at time zone 'Asia/Shanghai')::date
    then round(100.0 * count(*) filter (where d7) / count(*), 1) end as d7_pct,
  case when first_day + 30 < (now() at time zone 'Asia/Shanghai')::date
    then round(100.0 * count(*) filter (where d30) / count(*), 1) end as d30_pct
from returns
group by first_day
order by first_day;

-- 3. First-week funnel for installs first seen in the last 30 days: opened the app, finished
-- onboarding, viewed a panda, followed a panda, signed in. Each step counts within 7 days of
-- the install's first event, in any order.
with first_seen as (
  select install_id, min(occurred_at) as first_at
  from engagement.analytics_events
  group by install_id
  having min(occurred_at) >= now() - interval '30 days'
),
steps as (
  select f.install_id, e.name
  from first_seen f
  join engagement.analytics_events e
    on e.install_id = f.install_id
   and e.occurred_at < f.first_at + interval '7 days'
  group by f.install_id, e.name
)
select
  count(distinct install_id) as installs,
  count(distinct install_id) filter (where name = 'app_open') as opened,
  count(distinct install_id) filter (where name = 'onboarding_complete') as onboarded,
  count(distinct install_id) filter (where name = 'panda_view') as viewed_panda,
  count(distinct install_id) filter (where name = 'panda_follow') as followed_panda,
  count(distinct install_id) filter (where name = 'sign_in_success') as signed_in
from steps;
