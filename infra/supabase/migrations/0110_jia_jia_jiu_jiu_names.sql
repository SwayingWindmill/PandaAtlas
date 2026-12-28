-- 0110: the names two pandas were officially given.
-- 1. jia-jia-hk-2024 is 加加. Ocean Park named the twins born on 2024-08-15 加加 and 得得
--    (https://www.stheadline.com/society/3459105/). 佳佳, the park's older panda, was her primary name, with 加加
--    as an alias: this swaps them, so that search still finds both.
-- 2. jiu-jiu-madrid had no Chinese name. Guangzhou Zoo calls him 久久
--    (https://www.gz.gov.cn/zt/zzyyzq/bmdt/content/post_10499955.html).
-- A second run changes nothing.

begin;

update panda.names n
set value = r.new_value,
  normalized_value = r.new_value
from (
  values
    ('jia-jia-hk-2024', 'official', '佳佳', '加加'),
    ('jia-jia-hk-2024', 'alias', '加加', '佳佳')
) as r(slug, name_kind, old_value, new_value),
  panda.slugs s
where s.slug = r.slug
  and s.slug_kind = 'canonical'
  and n.panda_id = s.panda_id
  and n.language_tag = 'zh-Hans'
  and n.name_kind = r.name_kind
  and n.is_primary = (r.name_kind = 'official')
  and n.value = r.old_value;

insert into panda.names (panda_id, language_tag, name_kind, value, normalized_value, is_primary)
select s.panda_id, 'zh-Hans', 'official', '久久', '久久', true
from panda.slugs s
where s.slug = 'jiu-jiu-madrid'
  and s.slug_kind = 'canonical'
  and not exists (
    select 1 from panda.names n
    where n.panda_id = s.panda_id and n.language_tag = 'zh-Hans' and n.is_primary
  );

commit;
