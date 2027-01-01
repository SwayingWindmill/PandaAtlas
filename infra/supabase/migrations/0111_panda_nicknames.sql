-- 0111: what fans call five well-known pandas, so that search finds them by it and their own pages say it.
--   he-hua-chengdu: 花花 (https://www.peopleapp.com/column/30039448426-500000545124), "Hua Hua" in English
--     (https://epaper.chinadaily.com.cn/a/202309/05/WS64f66042a31020d7c67bc5dd.html) and 果赖, the word her keeper
--     calls her by (https://m.huanqiu.com/article/4Cs9SujFqki)
--   he-ye-chengdu: 叶子 (https://m.gmw.cn/2024-09/03/content_1303837928.htm)
--   meng-lan: 三太子 and 西直门三太子 (https://cbgc.scol.com.cn/news/8095884)
--   fu-bao: 福公主 (https://cn.chinadaily.com.cn/a/202307/22/WS64bbaf20a3109d7585e46076.html)
--   ya-ya-memphis: 西直门长公主 (https://m.gmw.cn/2026-02/03/content_1304329864.htm)
-- The last one had no Chinese name here yet: 丫丫 (same page).
-- A second run changes nothing.

begin;

insert into panda.names (panda_id, language_tag, name_kind, value, normalized_value, is_primary)
select s.panda_id, r.language_tag, r.name_kind, r.value, r.normalized_value, r.name_kind = 'official'
from (
  values
    ('he-hua-chengdu', 'zh-Hans', 'nickname', '花花', '花花'),
    ('he-hua-chengdu', 'zh-Hans', 'nickname', '果赖', '果赖'),
    ('he-hua-chengdu', 'en', 'nickname', 'Hua Hua', 'huahua'),
    ('he-ye-chengdu', 'zh-Hans', 'nickname', '叶子', '叶子'),
    ('meng-lan', 'zh-Hans', 'nickname', '三太子', '三太子'),
    ('meng-lan', 'zh-Hans', 'nickname', '西直门三太子', '西直门三太子'),
    ('fu-bao', 'zh-Hans', 'nickname', '福公主', '福公主'),
    ('ya-ya-memphis', 'zh-Hans', 'nickname', '西直门长公主', '西直门长公主'),
    ('ya-ya-memphis', 'zh-Hans', 'official', '丫丫', '丫丫')
) as r(slug, language_tag, name_kind, value, normalized_value)
join panda.slugs s on s.slug = r.slug and s.slug_kind = 'canonical'
on conflict do nothing;

commit;
