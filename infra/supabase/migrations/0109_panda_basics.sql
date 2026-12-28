-- Sex, life status and birth date that a panda's own record gives under "local.", but not in the published
-- field that lists, the family tree and the games read. Data only, and nothing is deleted.
-- 1. 浦浦 was published as female. The research center corrected that to male in 2018, and the panda's own record
--    says so (https://www.xinhuanet.com/politics/2018-04/26/c_129860187.htm). The old conclusion is retired and
--    the record's own takes its place.
-- 2. 友友 is alive. The death date in her record is that of her younger twin; her own record says so.
-- 3. Where the published field is empty, the record's own value is published with its certainty and sources.
--    Birth dates only when confirmed and no source gives another day: birthday pages and reminders have no way
--    to say that a date is uncertain.
-- A second run changes nothing.

begin;

update panda.fact_assertions a
set lifecycle_state = 'superseded'
from panda.slugs s
where s.slug = 'pu-pu-shenyang' and a.panda_id = s.panda_id
  and a.field_key = 'sex' and a.value_json = to_jsonb('female'::text) and a.lifecycle_state = 'active';

update panda.fact_conclusions c
set is_current = false
from panda.slugs s
where s.slug = 'pu-pu-shenyang' and c.panda_id = s.panda_id
  and c.field_key = 'sex' and c.value_json = to_jsonb('female'::text) and c.is_current;

update panda.fact_assertions a
set lifecycle_state = 'superseded'
from panda.slugs s
where s.slug = 'you-you-chongqing-2006' and a.panda_id = s.panda_id
  and a.field_key = 'death_date' and a.value_json = to_jsonb('2006-09-07'::text) and a.lifecycle_state = 'active';

update panda.fact_conclusions c
set is_current = false
from panda.slugs s
where s.slug = 'you-you-chongqing-2006' and c.panda_id = s.panda_id
  and c.field_key = 'death_date' and c.value_json = to_jsonb('2006-09-07'::text) and c.is_current;

create temporary table own_basics on commit drop as
select own.conclusion_id, own.panda_id, field.field_key, own.value_json, own.status, own.last_verified_on,
  'pa:record:' || s.slug || ':' || field.field_key || ':own' as assertion_id,
  coalesce((
    select max(past.conclusion_version) from panda.fact_conclusions past
    where past.panda_id = own.panda_id and past.field_key = field.field_key
  ), 0) + 1 as conclusion_version
from (values ('sex'), ('life_status'), ('birth_date')) as field(field_key)
join panda.fact_conclusions own on own.field_key = 'local.' || field.field_key and own.is_current
join panda.slugs s on s.panda_id = own.panda_id and s.slug_kind = 'canonical'
where case field.field_key
    when 'sex' then own.status in ('confirmed', 'provisional') and own.value_json #>> '{}' in ('male', 'female')
    when 'life_status' then own.status in ('confirmed', 'provisional') and own.value_json #>> '{}' in ('alive', 'deceased')
    else own.status = 'confirmed' and own.value_json #>> '{}' ~ '^\d{4}-\d{2}-\d{2}$'
      and not exists (
        select 1 from panda.fact_conclusions doubt
        where doubt.panda_id = own.panda_id and doubt.is_current
          and doubt.field_key ~ '^local\..*birth_date.*(conflict|variant)'
      )
  end
  and not exists (
    select 1 from panda.fact_conclusions published
    where published.panda_id = own.panda_id and published.field_key = field.field_key and published.is_current
  )
  and exists (
    select 1 from panda.fact_conclusion_assertions ca
    join panda.fact_assertion_sources source on source.assertion_id = ca.assertion_id and source.stance = 'supports'
    where ca.conclusion_id = own.conclusion_id
  );

insert into panda.fact_assertions (assertion_id, panda_id, field_key, value_json, certainty, last_verified_on)
select assertion_id, panda_id, field_key, value_json, status, last_verified_on from own_basics;

insert into panda.fact_assertion_sources (assertion_id, source_id, stance)
select distinct own.assertion_id, source.source_id, 'supports'
from own_basics own
join panda.fact_conclusion_assertions ca on ca.conclusion_id = own.conclusion_id
join panda.fact_assertion_sources source on source.assertion_id = ca.assertion_id and source.stance = 'supports';

with concluded as (
  insert into panda.fact_conclusions (panda_id, field_key, value_json, status, last_verified_on, conclusion_version)
  select panda_id, field_key, value_json, status, last_verified_on, conclusion_version from own_basics
  returning conclusion_id, panda_id, field_key
)
insert into panda.fact_conclusion_assertions (conclusion_id, assertion_id)
select concluded.conclusion_id, own.assertion_id
from concluded join own_basics own using (panda_id, field_key);

commit;
