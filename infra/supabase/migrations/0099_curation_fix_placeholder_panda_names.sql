-- Replace the placeholder primary names of 14 published pandas, requested by the owner on 2026-12-07.
-- These were working labels from the research batches (for example 秦岭2022幼崽母系依赖节点), shown on
-- the site as if they were names.
-- 1. an-an-qinling-bounded-mother is 安安, studbook 909, Zhu Zhu's daughter at the Qinling Four Rare
--    Animals Science Park: her own records already carry reported_name 安安.
-- 2. everland-cub-2026 is 曙宝 (Shu Bao), named by Everland on 2026-09-11
--    (https://www.news.cn/world/20260911/a4722136cd69405395584525a9cc3762/c.html).
-- 3. The other 12 have no official name. They read as "<mother>的 <birth year> 年幼崽" from their recorded
--    birth dates, with twin order where the records give it. 喜豆的幼崽 has no year: 2025 is when it was
--    photographed, not when it was born. 璨璨's cub is still one of two unresolved littermates, so it
--    keeps a relational name rather than 灿阳 or 青阳, which only Baidu Baike lists.
-- Only the current primary name changes; aliases stay. Each row matches the old value, so running this
-- again changes nothing.

begin;

update panda.names n
set value = r.new_value,
  normalized_value = r.new_normalized
from (
  values
    ('an-an-qinling-bounded-mother', 'zh-Hans', 'official', '秦岭2022幼崽母系依赖节点', '安安', '安安'),
    ('everland-cub-2026', 'zh-Hans', 'official', '爱宝乐园2026雌性幼崽', '曙宝', '曙宝'),
    ('everland-cub-2026', 'en', 'official_romanization', 'Everland 2026 female cub', 'Shu Bao', 'shubao'),
    ('ai-bang-2016-cub-66', 'zh-Hans', 'official', '爱浜2016仔', '爱浜的 2016 年幼崽', '爱浜的2016年幼崽'),
    ('ai-bang-2016-cub-66', 'en', 'official_romanization', 'Ai Bang''s 2016 Cub 66', 'Ai Bang''s 2016 cub', 'aibangs2016cub'),
    ('can-can-cub-2025', 'zh-Hans', 'official', '璨璨幼崽', '璨璨的 2024 年幼崽', '璨璨的2024年幼崽'),
    ('can-can-cub-2025', 'en', 'official_romanization', 'Can Can''s cub', 'Can Can''s 2024 cub', 'cancans2024cub'),
    ('en-en-cub-2026', 'zh-Hans', 'official', '恩恩2026幼崽', '恩恩的 2026 年幼崽', '恩恩的2026年幼崽'),
    ('feifei-unnamed-male-twin-2006', 'zh-Hans', 'official', '妃妃2006未具名雄性长仔', '妃妃的 2006 年双胞胎哥哥', '妃妃的2006年双胞胎哥哥'),
    ('feifei-unnamed-male-twin-2006', 'en', 'official_romanization', 'Fei Fei 2006 unnamed male twin', 'Fei Fei''s 2006 twin (elder)', 'feifeis2006twinelder'),
    ('guoguo-unnamed-cub-2012', 'zh-Hans', 'official', '帼帼2012未具名幼崽', '帼帼的 2012 年幼崽', '帼帼的2012年幼崽'),
    ('guoguo-unnamed-cub-2012', 'en', 'official_romanization', 'Unnamed 2012 cub of Guo Guo', 'Guo Guo''s 2012 cub', 'guoguos2012cub'),
    ('mang-zai-2026-cub-20260727', 'zh-Hans', 'official', '莽仔2026幼崽', '莽仔的 2026 年幼崽', '莽仔的2026年幼崽'),
    ('mang-zai-2026-cub-20260727', 'en', 'official_romanization', 'Mang Zai 2026 cub', 'Mang Zai''s 2026 cub', 'mangzais2026cub'),
    ('qian-qian-2026-cub-a', 'zh-Hans', 'official', '芊芊2026大崽', '芊芊的 2026 年双胞胎哥哥', '芊芊的2026年双胞胎哥哥'),
    ('qian-qian-2026-cub-b', 'zh-Hans', 'official', '芊芊2026二崽', '芊芊的 2026 年双胞胎弟弟', '芊芊的2026年双胞胎弟弟'),
    ('tan-tan-kobe-unnamed-cub-2008', 'zh-Hans', 'official', '旦旦2008神户未具名幼仔', '旦旦的 2008 年幼崽', '旦旦的2008年幼崽'),
    ('tan-tan-kobe-unnamed-cub-2008', 'en', 'official_romanization', 'Tan Tan 2008 Kobe unnamed cub', 'Tan Tan''s 2008 cub', 'tantans2008cub'),
    ('ueno-shinshin-cub-2012', 'zh-Hans', 'official', '上野真真×力力2012未具名雄仔', '真真的 2012 年幼崽', '真真的2012年幼崽'),
    ('ueno-shinshin-cub-2012', 'en', 'official_romanization', 'Shin Shin and Ri Ri''s unnamed male cub', 'Shin Shin''s 2012 cub', 'shinshins2012cub'),
    ('xi-dou-cub-2025', 'zh-Hans', 'official', '喜豆幼崽', '喜豆的幼崽', '喜豆的幼崽'),
    ('yaya493-younger-twin-2006', 'zh-Hans', 'official', '娅娅493 2006双胞胎妹妹', '娅娅的 2006 年双胞胎妹妹', '娅娅的2006年双胞胎妹妹')
) as r(slug, language_tag, name_kind, old_value, new_value, new_normalized),
  panda.slugs s
where s.slug = r.slug
  and s.slug_kind = 'canonical'
  and n.panda_id = s.panda_id
  and n.language_tag = r.language_tag
  and n.name_kind = r.name_kind
  and n.is_primary
  and n.value = r.old_value;

commit;
