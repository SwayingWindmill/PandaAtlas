-- 0105: the pair at Zoo Negara go by the names their own centre gives them, 辰星 and 晓月
-- (China Conservation and Research Center for the Giant Panda, 2026-12-21:
-- https://m.gmw.cn/2026-12/21/content_1304597257.htm; Xinhua, 2026-01-10:
-- https://www.news.cn/world/20260110/f0ba888c827540199674c071e01c3063/c.html).
-- 晨星 and 小月 were the primary names, with the right ones as aliases: this swaps them, so that search
-- still finds both. Each row matches the old value, so running this again changes nothing.

begin;

update panda.names n
set value = r.new_value,
  normalized_value = r.new_value
from (
  values
    ('chen-xing-malaysia', 'official', '晨星', '辰星'),
    ('chen-xing-malaysia', 'alias', '辰星', '晨星'),
    ('xiao-yue-malaysia', 'official', '小月', '晓月'),
    ('xiao-yue-malaysia', 'alias', '晓月', '小月')
) as r(slug, name_kind, old_value, new_value),
  panda.slugs s
where s.slug = r.slug
  and s.slug_kind = 'canonical'
  and n.panda_id = s.panda_id
  and n.language_tag = 'zh-Hans'
  and n.name_kind = r.name_kind
  and n.is_primary = (r.name_kind = 'official')
  and n.value = r.old_value;

commit;
