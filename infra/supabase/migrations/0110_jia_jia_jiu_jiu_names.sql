-- 0110: the names two pandas were officially given.
-- 1. jia-jia-hk-2024 is 加加. Ocean Park named the twins born on 2024-08-15 加加 and 得得
--    (https://www.stheadline.com/society/3459105/). 佳佳, the park's older panda, was her primary name by mistake, with
--    加加 as an alias. 佳佳 stays as an old spelling: search still finds her by it, and no page calls her so.
-- 2. jiu-jiu-madrid had no Chinese name. Guangzhou Zoo calls him 久久
--    (https://www.gz.gov.cn/zt/zzyyzq/bmdt/content/post_10499955.html).
-- A second run changes nothing.

begin;

-- One after the other: a panda has one primary name in a language at a time.
update panda.names n
set name_kind = 'historic_spelling', is_primary = false
from panda.slugs s
where s.slug = 'jia-jia-hk-2024'
  and s.slug_kind = 'canonical'
  and n.panda_id = s.panda_id
  and n.language_tag = 'zh-Hans'
  and n.name_kind = 'official'
  and n.value = '佳佳';

update panda.names n
set name_kind = 'official', is_primary = true
from panda.slugs s
where s.slug = 'jia-jia-hk-2024'
  and s.slug_kind = 'canonical'
  and n.panda_id = s.panda_id
  and n.language_tag = 'zh-Hans'
  and n.name_kind = 'alias'
  and n.value = '加加';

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
