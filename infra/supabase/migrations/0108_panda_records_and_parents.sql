-- Five corrections to published panda records, for the family tree. Data only.
-- 1. 永明 is not 良浜's father. Adventure World says that he fathered ten cubs with her, and that 梅梅 gave
--    birth to her two months after coming to Japan, where 永明 already lived
--    (https://www.aws-s.com/en/panda_breeding_and_research/en/history/individuals.html).
--    data/curation/panda-enrichment/top-pandas.json no longer says so either.
-- 2. 432 parents that only a panda's own record names become parentage records, with the sources of that
--    record. A provisional record, or a parent found only by a name that several pandas share, stays
--    tentative. Records that mark the parentage as disputed are left out.
-- 3. Three pandas carried the birth date of one of their cubs. 丫丫 and 鸿禧 get the date that their own record
--    gives with its source. 玲玲 came to Washington in 1972 and her record gives no birth date, so the wrong
--    one goes and nothing takes its place.
-- 4. 爱浜 is alive. The death date in her record is that of the son she lost in May 2016; her own record says so.
-- 5. 22 pandas were stored twice, under two slugs. Each pair has the same birth date and the same
--    parents, twin or day of death. panda.merge_panda keeps one and lets the old slug resolve to it.
-- Pandas, facts and sources that a database does not have are skipped, and a second run changes nothing.

begin;

update lineage.parentage_assertions a
set status = 'superseded', updated_at = now()
from panda.slugs child, panda.slugs parent
where child.slug = 'rauhin-shirahama' and a.child_id = child.panda_id
  and parent.slug = 'eimei-shirahama' and a.parent_id = parent.panda_id
  and a.parent_role = 'father'
  and a.status = 'confirmed';

create temporary table recorded_parents on commit drop as
select distinct on (child.panda_id, r.parent_role)
  'lin:record:' || r.child || ':' || r.parent_role || ':' || r.parent as assertion_id,
  child.panda_id as child_id,
  parent.panda_id as parent_id,
  r.parent_role,
  case when c.status = 'confirmed' and r.sure then 'confirmed' else 'tentative' end as status,
  c.last_verified_on,
  c.conclusion_id
from (
  values
    ('a-ling-yeye-offspring-2008', 'mother', 'ye-ye-wolong-matriarch-1999', 'local.mother', 'ye-ye-wolong-matriarch-1999', true),
    ('ai-ai-meiqing-twin-2016', 'father', 'shen-wei-tiantian-offspring', 'local.father_subject_resolution', 'shen-wei-tiantian-offspring', true),
    ('ai-bang-2016-cub-66', 'mother', 'ai-bang-shirahama-2006', 'local.mother', 'ai-bang-shirahama-2006', true),
    ('ai-hu-aili-offspring-2025', 'mother', 'ai-li-chengdu-2011', 'local.mother_subject_resolution', 'ai-li-chengdu-2011', true),
    ('ai-jiu-aili-offspring-2020', 'mother', 'ai-li-chengdu-2011', 'local.mother', 'ai-li-chengdu-2011', true),
    ('ai-li-chengdu-2011', 'father', 'shuhin-shirahama', 'local.father', 'shuhin-shirahama', true),
    ('ai-ni-aibang-offspring-2025', 'mother', 'ai-bang-shirahama-2006', 'local.mother_subject_resolution', 'ai-bang-shirahama-2006', true),
    ('ai-si-aili-twin-2022', 'mother', 'ai-li-chengdu-2011', 'local.mother', 'ai-li-chengdu-2011', true),
    ('aihin-shirahama', 'father', 'eimei-shirahama', 'local.parents', 'eimei-shirahama', true),
    ('aihin-shirahama', 'mother', 'meimei-shirahama', 'local.parents', 'meimei-shirahama', true),
    ('an-an-hk-2019', 'father', 'wu-gang-bifengxia-breeding-male', 'local.father_subject_resolution', 'wu-gang-bifengxia-breeding-male', true),
    ('an-an-hk-2019', 'mother', 'lin-bing', 'local.mother_subject_resolution', 'lin-bing', true),
    ('an-bao-zhangka-twin-2022', 'mother', 'zhang-ka-sushan-mother', 'local.mother_subject_resolution', 'zhang-ka-sushan-mother', true),
    ('ao-ao-zhangka-offspring-2008', 'mother', 'zhang-ka-sushan-mother', 'local.mother_subject_resolution', 'zhang-ka-sushan-mother', true),
    ('ao-ke-xianxian-twin-2023', 'mother', 'xian-xian-princess-offspring-2014', 'local.mother', 'xian-xian-princess-offspring-2014', true),
    ('ba-te-yichang-offspring-2017', 'mother', 'yi-chang-shuixiu-offspring-2012', 'local.mother_subject_resolution', 'yi-chang-shuixiu-offspring-2012', true),
    ('bai-feng-xiaobaitu-twin-2020', 'mother', 'xiao-bai-tu-beijing-baitian-mother', 'local.mother_subject_resolution', 'xiao-bai-tu-beijing-baitian-mother', true),
    ('bai-jun-dabaitu-offspring-2023', 'mother', 'da-bai-tu-766', 'local.mother_subject_resolution', 'da-bai-tu-766', true),
    ('bai-tian', 'father', 'lu-lu-beijing-fuxing-father', 'local.parents', 'Lu Lu / 芦芦', true),
    ('bai-tian', 'mother', 'xiao-bai-tu-beijing-baitian-mother', 'local.parents', 'Xiao Bai Tu / 小白兔', true),
    ('bai-xue-xiaobaitu-twin-2020', 'mother', 'xiao-bai-tu-beijing-baitian-mother', 'local.mother_subject_resolution', 'xiao-bai-tu-beijing-baitian-mother', true),
    ('bao-le-zhangka-cub-2006', 'mother', 'zhang-ka-sushan-mother', 'local.mother_subject_resolution', 'zhang-ka-sushan-mother', true),
    ('bazi-qinling', 'father', 'qizai-qinling', 'local.parents', 'qizai-qinling', true),
    ('bazi-qinling', 'mother', 'zheng-zheng-qinling', 'local.parents', 'zheng-zheng-qinling', true),
    ('bei-bei-chengdu-2008', 'father', 'lin-lin-chengdu-breeding-male', 'local.father', 'Lin Lin / 琳琳', false),
    ('bei-bei-chengdu-2008', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('bei-bing-beichuan-offspring-2025', 'mother', 'bei-chuan-beichen-bounded-mother', 'local.mother_subject_resolution', 'bei-chuan-beichen-bounded-mother', true),
    ('bei-chen-chengdu-companion', 'mother', 'bei-chuan-beichen-bounded-mother', 'local.mother_subject_resolution', 'bei-chuan-beichen-bounded-mother', true),
    ('bei-xia-beichuan-twin-2022', 'mother', 'bei-chuan-beichen-bounded-mother', 'local.mother_subject_resolution', 'bei-chuan-beichen-bounded-mother', true),
    ('bing-cheng-wangjia-offspring-2014', 'mother', 'wang-jia-yaan-2007', 'local.mother', 'wang-jia-yaan-2007', true),
    ('bing-xue-sixue-offspring-2023', 'mother', 'si-xue-shanghai-2006', 'local.mother', 'si-xue-shanghai-2006', true),
    ('can-can-cub-2025', 'mother', 'can-can-shenshuping', 'local.mother', '璨璨', true),
    ('cc-xiaoyatou-offspring-2023', 'mother', 'xiao-yatou', 'local.mother', 'Xiao Yatou / 小丫头', true),
    ('chao-chao-erqiao-offspring-2022', 'mother', 'er-qiao-chengdu-maternal-line', 'local.mother', 'er-qiao-chengdu-maternal-line', true),
    ('chao-tian-jiao-xidou-offspring-2020', 'mother', 'xi-dou-shenshuping-bounded-mother', 'local.mother_subject_resolution', 'xi-dou-shenshuping-bounded-mother', true),
    ('cheng-ji-chengcheng-offspring-2000', 'mother', 'cheng-cheng-chengdu-matriarch-1985', 'local.mother_name', 'Cheng Cheng / 成成', true),
    ('cheng-lan-chengda-twin-2017', 'mother', 'cheng-da-chengji-offspring-2011', 'local.mother', 'cheng-da-chengji-offspring-2011', true),
    ('chu-lin-madrid-1982', 'mother', 'shao-shao-madrid-1978', 'local.mother', 'shao-shao-madrid-1978', true),
    ('chu-xin-zhuangmei-twin-2016', 'mother', 'zhuang-mei-baixue-twin-2008', 'local.mother', 'zhuang-mei-baixue-twin-2008', true),
    ('chuan-zai-beichuan-offspring-2018', 'mother', 'bei-chuan-beichen-bounded-mother', 'local.mother_subject_resolution', 'bei-chuan-beichen-bounded-mother', true),
    ('chuang-chuang', 'mother', 'bai-xue-shanghai-sixue-mother', 'local.mother_subject_resolution', 'bai-xue-shanghai-sixue-mother', true),
    ('chulina', 'father', 'bing-xing', 'local.parents', 'bing-xing', true),
    ('chulina', 'mother', 'hua-zui-ba', 'local.parents', 'hua-zui-ba', true),
    ('chun-qiao-wuhan-2015', 'mother', 'zhen-zhen', 'local.mother', 'Zhen Zhen / 珍珍', false),
    ('cui-cui-shuixiu-twin-2018', 'mother', 'shui-xiu-shenshuping', 'local.mother_subject_resolution', 'shui-xiu-shenshuping', true),
    ('cui-cui-wuhan-lineage', 'mother', 'ye-ye-wolong-matriarch-1999', 'local.mother', 'Ye Ye / 晔晔', false),
    ('da-mei-chengda-twin-2017', 'father', 'mei-lan', 'local.father_subject_resolution', 'mei-lan', true),
    ('da-mei-chengda-twin-2017', 'mother', 'cheng-da-chengji-offspring-2011', 'local.mother', 'cheng-da-chengji-offspring-2011', true),
    ('da-ni-nini-twin-2015', 'mother', 'ni-ni-chengji-twin-2008', 'local.mother_name', 'Ni Ni / 妮妮', true),
    ('dan-hong-gao-chengdu-2020', 'mother', 'mao-mao-chengdu-2003', 'local.mother', 'mao-mao-chengdu-2003', true),
    ('de-de-madrid', 'father', 'bing-xing', 'local.parents', 'bing-xing', true),
    ('de-de-madrid', 'mother', 'hua-zui-ba', 'local.parents', 'hua-zui-ba', true),
    ('di-di-jiajia-offspring-1994', 'father', 'pan-pan-baoxing', 'local.father_subject_resolution', 'pan-pan-baoxing', true),
    ('di-di-jiajia-offspring-1994', 'mother', 'jia-jia-ocean-park', 'local.mother_subject_resolution', 'jia-jia-ocean-park', true),
    ('dian-dian-beijing-2015', 'mother', 'ying-hua-beijing-lineage', 'local.mother', 'Ying Hua / 瑛华', true),
    ('dian-dian-qinghe-twin-2015', 'mother', 'qing-he-fuzhou-lineage', 'local.mother_subject_resolution', 'qing-he-fuzhou-lineage', true),
    ('dong-qia-pingping-twin-2021', 'mother', 'ping-ping-guoguo-704', 'local.mother_subject_resolution', 'ping-ping-guoguo-704', true),
    ('dou-ban-baobao-offspring-2020', 'mother', 'bao-bao', 'local.mother_subject_resolution', 'bao-bao', true),
    ('dou-dou-xidou-twin-2018', 'mother', 'xi-dou-shenshuping-bounded-mother', 'local.mother_subject_resolution', 'xi-dou-shenshuping-bounded-mother', true),
    ('duo-duo-ccrcgp-current', 'mother', 'you-you-shanghai-historic', 'local.mother', 'you-you-shanghai-historic', true),
    ('eihin-shirahama', 'father', 'eimei-shirahama', 'local.parents', 'eimei-shirahama', true),
    ('eihin-shirahama', 'mother', 'rauhin-shirahama', 'local.parents', 'rauhin-shirahama', true),
    ('eimei-shirahama', 'mother', 'yong-yong-beijing-245', 'local.mother_subject_resolution', 'yong-yong-beijing-245', true),
    ('er-qiao-chengdu-maternal-line', 'father', 'shuhin-shirahama', 'local.father', 'shuhin-shirahama', true),
    ('er-shun', 'father', 'ling-ling-chongqing-1995', 'local.father', 'ling-ling-chongqing-1995', true),
    ('er-shun', 'mother', 'ya-ya-chongqing', 'local.mother', 'ya-ya-chongqing', true),
    ('er-xi-chengdu-lineage', 'mother', 'er-yatou-chengdu-1993', 'local.mother', 'er-yatou-chengdu-1993', true),
    ('fei-hong-shenbin-offspring-2024', 'mother', 'shen-bin-lesheng-offspring-2009', 'local.mother_subject_resolution', 'shen-bin-lesheng-offspring-2009', true),
    ('feng-bang-japan', 'father', 'eimei-shirahama', 'local.parents', 'Eimei / 永明', true),
    ('feng-bang-japan', 'mother', 'rauhin-shirahama', 'local.parents', 'Rauhin / 良浜', true),
    ('feng-ye-ranran-offspring-2023', 'mother', 'ran-ran-1062', 'local.mother_subject_resolution', 'ran-ran-1062', true),
    ('fu-long-vienna-2007', 'father', 'long-hui', 'local.parents', 'Long Hui / 龙徽', true),
    ('fu-long-vienna-2007', 'mother', 'yang-yang-vienna', 'local.mother_subject_resolution', 'yang-yang-vienna', true),
    ('fu-ru-fulu-twin-2022', 'mother', 'fu-lu-yinghua-offspring-2013', 'local.mother_subject_resolution', 'fu-lu-yinghua-offspring-2013', true),
    ('fu-shuang-atlanta', 'mother', 'fu-lu-yinghua-offspring-2013', 'local.mother_subject_resolution', 'fu-lu-yinghua-offspring-2013', true),
    ('fu-tao-yinghua-twin-2019', 'mother', 'ying-hua-beijing-lineage', 'local.mother_subject_resolution', 'ying-hua-beijing-lineage', true),
    ('fu-wa-kelin-twin-2015', 'mother', 'ke-lin-fuzhou-rongyao-mother', 'local.mother', 'ke-lin-fuzhou-rongyao-mother', true),
    ('fu-xing', 'father', 'lu-lu-beijing-fuxing-father', 'local.father_subject_resolution', 'lu-lu-beijing-fuxing-father', true),
    ('gang-beng-er-1151', 'mother', 'ping-ping-guoguo-704', 'local.mother_subject_resolution', 'ping-ping-guoguo-704', true),
    ('gang-gang-anshan', 'father', 'jin-ke-ccrcgp-breeding-male', 'local.parents', 'Jin Ke / 津柯', true),
    ('gang-gang-anshan', 'mother', 'fei-fei-anshan-ganggang-mother', 'local.parents', 'Fei Fei / 妃妃', true),
    ('gong-zai-chenggong-offspring-2008', 'father', 'xiao-ping-ping-342', 'local.father_subject_resolution', 'xiao-ping-ping-342', true),
    ('guo-guo-jiajia-offspring-1996', 'mother', 'jia-jia-ocean-park', 'local.mother_subject_resolution', 'jia-jia-ocean-park', true),
    ('guoguo-unnamed-cub-2012', 'father', 'lu-lu-beijing-fuxing-father', 'local.father_subject_resolution', 'lu-lu-beijing-fuxing-father', true),
    ('guoguo-unnamed-cub-2012', 'mother', 'guo-guo-jiajia-offspring-1996', 'local.mother_subject_resolution', 'guo-guo-jiajia-offspring-1996', true),
    ('han-yuan-708', 'mother', 'long-xin-516', 'local.mother_subject_resolution', 'long-xin-516', true),
    ('hang-bao-xinxin-offspring-2020', 'mother', 'xin-xin-haizi-offspring-2013', 'local.mother_subject_resolution', 'xin-xin-haizi-offspring-2013', true),
    ('hao-jing-dani-offspring-2024', 'mother', 'da-ni-nini-twin-2015', 'local.mother', 'da-ni-nini-twin-2015', true),
    ('hao-qi-chongqing-2013', 'father', 'ling-ling-chongqing-1995', 'local.father', 'Ling Ling / 灵灵', false),
    ('hao-yu-dani-offspring-2024', 'mother', 'da-ni-nini-twin-2015', 'local.mother', 'da-ni-nini-twin-2015', true),
    ('hao-yue-ximei-offspring-2018', 'mother', 'xi-mei-chengdu-lineage', 'local.mother', 'xi-mei-chengdu-lineage', true),
    ('he-feng-shanghai-1028', 'mother', 'cheng-gong-chengdu-maternal-line', 'local.mother', 'cheng-gong-chengdu-maternal-line', true),
    ('he-he-shenshuping', 'mother', 'cao-cao-hehe-bounded-mother', 'local.mother_subject_resolution', 'cao-cao-hehe-bounded-mother', true),
    ('he-hua-chengdu', 'father', 'mei-lan', 'local.parents', 'Mei Lan / 美兰', true),
    ('he-xing-xining', 'father', 'yong-yong-chengdu-breeding-male', 'local.parents', 'Yong Yong / 勇勇', false),
    ('he-xu-heqi-twin-2025', 'mother', 'he-qi-chenggong-offspring-2011', 'local.mother_subject_resolution', 'he-qi-chenggong-offspring-2011', true),
    ('he-ye-chengdu', 'father', 'mei-lan', 'local.parents', 'Mei Lan / 美兰', true),
    ('he-yue-heqi-twin-2025', 'mother', 'he-qi-chenggong-offspring-2011', 'local.mother_subject_resolution', 'he-qi-chenggong-offspring-2011', true),
    ('hong-dou-xidou-cub', 'mother', 'xi-dou-shenshuping-bounded-mother', 'local.mother_subject_resolution', 'xi-dou-shenshuping-bounded-mother', true),
    ('hua-ao-huamei-offspring-2007', 'mother', 'hua-mei', 'local.mother', 'hua-mei', true),
    ('hua-baobei-yinghua-twin-2022', 'mother', 'ying-hua-beijing-lineage', 'local.mother_subject_resolution', 'ying-hua-beijing-lineage', true),
    ('hua-hu-caocao-twin-2013', 'mother', 'cao-cao-hehe-bounded-mother', 'local.mother_subject_resolution', 'cao-cao-hehe-bounded-mother', true),
    ('hua-jiao-caocao-twin-2013', 'mother', 'cao-cao-hehe-bounded-mother', 'local.mother_subject_resolution', 'cao-cao-hehe-bounded-mother', true),
    ('hua-long-huamei-offspring-2007', 'mother', 'hua-mei', 'local.mother', 'hua-mei', true),
    ('hua-mei', 'father', 'shi-shi-sandiego-huamei-sire', 'local.father_subject_resolution', 'shi-shi-sandiego-huamei-sire', true),
    ('hua-mei', 'mother', 'bai-yun', 'local.parents', 'bai-yun', true),
    ('hua-meng-meng-huamei-twin-2019', 'mother', 'hua-mei', 'local.mother', 'Hua Mei / 华美', true),
    ('hua-rong-huamei-offspring-2013', 'father', 'wu-gang-bifengxia-breeding-male', 'local.father', 'wu-gang-bifengxia-breeding-male', true),
    ('hua-sheng-guoguo-cub-2016-shanghai', 'mother', 'guo-guo-jiajia-offspring-1996', 'local.mother_subject_resolution', 'guo-guo-jiajia-offspring-1996', true),
    ('huan-cai-meihuan-offspring-2022', 'mother', 'mei-huan-atlanta-2013', 'local.mother', 'mei-huan-atlanta-2013', true),
    ('huan-huan', 'father', 'lin-lin-chengdu-breeding-male', 'local.father', 'Lin Lin / 琳琳', false),
    ('huan-huan', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('hui-hui-shuhui-bounded-mother', 'mother', 'xi-mei-chengdu-lineage', 'local.mother_subject_resolution', 'xi-mei-chengdu-lineage', true),
    ('hui-hui-ximei-twin-2005', 'mother', 'xi-mei-chengdu-lineage', 'local.mother', 'xi-mei-chengdu-lineage', true),
    ('huo-yan-yiran-offspring-2021', 'mother', 'yi-ran-shuixiu-offspring-2012', 'local.mother_subject_resolution', 'yi-ran-shuixiu-offspring-2012', true),
    ('ji-cheng-jili-twin-2025', 'mother', 'ji-li-chengji-twin-2007', 'local.mother_subject_resolution', 'ji-li-chengji-twin-2007', true),
    ('ji-fu-cuicui-offspring-2022', 'mother', 'cui-cui-wuhan-lineage', 'local.mother', 'cui-cui-wuhan-lineage', true),
    ('ji-ni-xiaobaitu-mother', 'mother', 'yong-yong-beijing-245', 'local.mother_subject_resolution', 'yong-yong-beijing-245', true),
    ('ji-qing-dabaitu-twin-2019', 'mother', 'da-bai-tu-766', 'local.mother_subject_resolution', 'da-bai-tu-766', true),
    ('ji-ran-jili-offspring-2022', 'mother', 'ji-li-chengji-twin-2007', 'local.mother', 'ji-li-chengji-twin-2007', true),
    ('ji-xian-jili-twin-2025', 'mother', 'ji-li-chengji-twin-2007', 'local.mother_subject_resolution', 'ji-li-chengji-twin-2007', true),
    ('jia-bai-yaan-2020', 'mother', 'wang-jia-yaan-2007', 'local.mother', 'wang-jia-yaan-2007', true),
    ('jia-le-jinshan-offspring-2023', 'mother', 'jin-shan-sushan-offspring-2017', 'local.mother_subject_resolution', 'jin-shan-sushan-offspring-2017', true),
    ('jia-yang-yaan-2020', 'mother', 'wang-jia-yaan-2007', 'local.mother', 'wang-jia-yaan-2007', true),
    ('jian-jian-macao', 'father', 'kai-kai-macao-2015', 'local.parents', 'kai-kai-macao-2015', true),
    ('jian-jian-macao', 'mother', 'xin-xin-macao-2015', 'local.parents', 'xin-xin-macao-2015', true),
    ('jiao-ao-dajiao-offspring-2016', 'mother', 'da-jiao-chengdu-lineage', 'local.mother', 'da-jiao-chengdu-lineage', true),
    ('jiao-xiao-jiaozi-twin-2006', 'mother', 'jiao-zi-bingbing-offspring-1995', 'local.mother', 'jiao-zi-bingbing-offspring-1995', true),
    ('jiao-yi-dajiao-offspring-2022', 'mother', 'da-jiao-chengdu-lineage', 'local.mother', 'da-jiao-chengdu-lineage', true),
    ('jie-rui-sushan-offspring-2016', 'mother', 'su-shan-zhangnian-2011', 'local.mother_subject_resolution', 'su-shan-zhangnian-2011', true),
    ('jin-bao-zhaomei-offspring-2019', 'mother', 'zhao-mei', 'local.mother_subject_resolution', 'zhao-mei', true),
    ('jin-dou-zhaomei-offspring-2023', 'mother', 'zhao-mei', 'local.mother_subject_resolution', 'zhao-mei', true),
    ('jin-du-du-dujiangyan-2019', 'mother', 'hua-mei', 'local.mother', 'Hua Mei / 华美', true),
    ('jin-hui-zhenzhen-offspring-2024', 'father', 'zi-jin-rescued-wild-sire', 'local.father_subject_resolution', 'zi-jin-rescued-wild-sire', true),
    ('jin-hui-zhenzhen-offspring-2024', 'mother', 'zhen-zhen', 'local.mother', 'zhen-zhen', true),
    ('jin-shan-sushan-offspring-2017', 'mother', 'su-shan-zhangnian-2011', 'local.mother_subject_resolution', 'su-shan-zhangnian-2011', true),
    ('jin-xiao', 'mother', 'zhao-mei', 'local.mother', 'zhao-mei', true),
    ('jing-ao-chengdu-2015', 'mother', 'jing-jing-chengdu-2005', 'local.mother', 'jing-jing-chengdu-2005', true),
    ('jing-jing-chengdu-2005', 'father', 'kobe-chengdu-1992-cohort', 'local.father', 'Kobe / 科比', false),
    ('jing-jing-chengdu-2005', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('jing-liang-fuzhou', 'mother', 'jing-jing-chengdu-2005', 'local.mother', 'Jing Jing / 晶晶', true),
    ('jing-yun-chengdu-2015', 'mother', 'jing-jing-chengdu-2005', 'local.mother', 'jing-jing-chengdu-2005', true),
    ('jun-jun-chengdu-2011', 'mother', 'mao-mao-chengdu-2003', 'local.mother', 'mao-mao-chengdu-2003', true),
    ('kai-kai-macao-2015', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('kang-kang-macao', 'father', 'kai-kai-macao-2015', 'local.parents', 'kai-kai-macao-2015', true),
    ('kang-kang-macao', 'mother', 'xin-xin-macao-2015', 'local.parents', 'xin-xin-macao-2015', true),
    ('ke-ke-hk-2019', 'father', 'jin-ke-ccrcgp-breeding-male', 'local.father_subject_resolution', 'jin-ke-ccrcgp-breeding-male', true),
    ('ke-ke-hk-2019', 'mother', 'han-yuan-708', 'local.mother_subject_resolution', 'han-yuan-708', true),
    ('ke-nian-olympia-offspring-2022', 'mother', 'olympia-kelin-twin-2015', 'local.mother', 'olympia-kelin-twin-2015', true),
    ('ke-yu-olympia-offspring-2024', 'mother', 'olympia-kelin-twin-2015', 'local.mother', 'olympia-kelin-twin-2015', true),
    ('ke-yuan-hanyuan-offspring-2020', 'mother', 'han-yuan-708', 'local.mother_subject_resolution', 'han-yuan-708', true),
    ('lan-bao-shulan-offspring-2002', 'mother', 'shu-lan-susu-twin-1994', 'local.mother', 'shu-lan-susu-twin-1994', true),
    ('lang-yue', 'father', 'xing-ya', 'local.father', 'xing-ya', true),
    ('lang-yue', 'mother', 'wu-wen', 'local.mother', 'wu-wen', true),
    ('le-bao', 'mother', 'long-xin-516', 'local.mother_subject_resolution', 'long-xin-516', true),
    ('le-shan-chengdu-2006', 'father', 'lin-lin-chengdu-breeding-male', 'local.father', 'Lin Lin / 琳琳', false),
    ('le-shui-chengdu-2006', 'father', 'lin-lin-chengdu-breeding-male', 'local.father', 'Lin Lin / 琳琳', false),
    ('liang-liang-chapultepec-1983', 'father', 'pe-pe-chapultepec-1974', 'local.parents', 'pe-pe-chapultepec-1974', true),
    ('liang-liang-chapultepec-1983', 'mother', 'ying-ying-chapultepec-1974', 'local.parents', 'ying-ying-chapultepec-1974', true),
    ('liang-liang-chongqing-2000', 'mother', 'ying-ying-sensen-bounded-mother', 'local.mother_subject_resolution', 'ying-ying-sensen-bounded-mother', true),
    ('liang-yue-chongqing', 'father', 'ling-ling-chongqing-1995', 'local.father_subject_resolution', 'ling-ling-chongqing-1995', true),
    ('liang-yue-chongqing', 'mother', 'ya-ya-chongqing', 'local.mother_subject_resolution', 'ya-ya-chongqing', true),
    ('lin-bing', 'father', 'chuang-chuang', 'local.parents', 'chuang-chuang', true),
    ('lin-bing', 'mother', 'lin-hui', 'local.parents', 'lin-hui', true),
    ('lin-yang-tangtang-twin-2001', 'father', 'pan-pan-baoxing', 'local.father_subject_resolution', 'pan-pan-baoxing', true),
    ('ling-ling-chongqing-1995', 'mother', 'xin-xing-chongqing-1982', 'local.mother', 'Xin Xing / 新星', false),
    ('liu-liu-xiaoyatou-twin-2019', 'mother', 'xiao-yatou', 'local.mother', 'Xiao Ya Tou / 小丫头', true),
    ('liu-yi-chengji-offspring-2011', 'mother', 'cheng-ji-chengcheng-offspring-2000', 'local.mother', 'cheng-ji-chengcheng-offspring-2000', true),
    ('long-long-kobe-jiajia-offspring-1995', 'mother', 'jia-jia-ocean-park', 'local.mother_subject_resolution', 'jia-jia-ocean-park', true),
    ('long-pan-panqing-twin-2024', 'mother', 'pan-qing-1024', 'local.mother_subject_resolution', 'pan-qing-1024', true),
    ('long-xin-516', 'father', 'pan-pan-baoxing', 'local.father_subject_resolution', 'pan-pan-baoxing', true),
    ('long-ye-ranran-offspring-2023', 'mother', 'ran-ran-1062', 'local.mother_subject_resolution', 'ran-ran-1062', true),
    ('lu-lu-aibang-twin-2017', 'mother', 'ai-bang-shirahama-2006', 'local.mother', 'ai-bang-shirahama-2006', true),
    ('lun-bin-meilun-offspring-2025', 'mother', 'mei-lun-atlanta-2013', 'local.mother_subject_resolution', 'mei-lun-atlanta-2013', true),
    ('lun-wen-meilun-sibling-2023', 'mother', 'mei-lun-atlanta-2013', 'local.mother', 'mei-lun-atlanta-2013', true),
    ('lun-wu-meilun-sibling-2023', 'mother', 'mei-lun-atlanta-2013', 'local.mother', 'mei-lun-atlanta-2013', true),
    ('mang-can-can-chongqing-2023', 'mother', 'mang-zai-chongqing-2011', 'local.mother', 'Mang Zai / 莽仔', true),
    ('mang-zai-2026-cub-20260727', 'mother', 'mang-zai-chongqing-2011', 'local.mother', 'mang-zai-chongqing-2011', true),
    ('mao-mao-chengdu-2003', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('mao-mao-shuixiu-offspring-2021', 'mother', 'shui-xiu-shenshuping', 'local.mother_subject_resolution', 'shui-xiu-shenshuping', true),
    ('mao-sun', 'father', 'xiong-bang-shirahama-2001', 'local.father', 'Xiong Bang / 雄浜', true),
    ('mao-sun', 'mother', 'mao-mao-chengdu-2003', 'local.mother', 'mao-mao-chengdu-2003', true),
    ('mei-ling-huamei-offspring-2004', 'father', 'ling-ling-meiling-bounded-sire', 'local.father_subject_resolution', 'ling-ling-meiling-bounded-sire', true),
    ('mei-pan-panqing-twin-2024', 'mother', 'pan-qing-1024', 'local.mother_subject_resolution', 'pan-qing-1024', true),
    ('mei-qing-hemei-offspring-2025', 'mother', 'he-mei-chenggong-offspring-2011', 'local.mother_subject_resolution', 'he-mei-chenggong-offspring-2011', true),
    ('mei-sheng', 'father', 'gao-gao', 'local.parents', 'gao-gao', true),
    ('mei-sheng', 'mother', 'bai-yun', 'local.parents', 'bai-yun', true),
    ('meng-bao-beijing-2018', 'father', 'mei-lan', 'local.parents', 'Mei Lan / 美兰', true),
    ('meng-er-beijing-2013', 'father', 'yong-yong-chengdu-breeding-male', 'local.father', 'Yong Yong / 勇勇', false),
    ('meng-lan', 'father', 'mei-lan', 'local.parents', 'Mei Lan / 美兰', true),
    ('meng-tian', 'father', 'jiao-qing', 'local.parents', 'jiao-qing', true),
    ('meng-yu-beijing-2018', 'father', 'mei-lan', 'local.parents', 'Mei Lan / 美兰', true),
    ('ming-ming-chengdu-2013', 'mother', 'qi-yuan-chengdu-1999', 'local.mother', 'qi-yuan-chengdu-1999', true),
    ('mu-ye-caocao-offspring-2019', 'mother', 'cao-cao-hehe-bounded-mother', 'local.mother', 'Cao Cao / 草草', false),
    ('nan-nan-chengdu-2013', 'father', 'yong-yong-chengdu-breeding-male', 'local.father', 'Yong Yong / 勇勇', false),
    ('nan-nan-chengdu-2013', 'mother', 'da-jiao-chengdu-lineage', 'local.mother', 'Da Jiao / 大娇', true),
    ('nan-xiao-yue-wangjia-offspring-2018', 'mother', 'wang-jia-yaan-2007', 'local.mother', 'wang-jia-yaan-2007', true),
    ('nao-nao-erqiao-offspring-2022', 'mother', 'er-qiao-chengdu-maternal-line', 'local.mother', 'er-qiao-chengdu-maternal-line', true),
    ('ni-hao-xiaoni-offspring-2023', 'mother', 'xiao-ni-nini-twin-2015', 'local.mother', 'xiao-ni-nini-twin-2015', true),
    ('ni-ke-nini-twin-2017', 'mother', 'ni-ni-chengji-twin-2008', 'local.mother_name', 'Ni Ni / 妮妮', true),
    ('ni-na-nini-twin-2017', 'mother', 'ni-ni-chengji-twin-2008', 'local.mother_name', 'Ni Ni / 妮妮', true),
    ('ni-ni-chengji-twin-2008', 'father', 'xiao-ping-ping-342', 'local.father_subject_resolution', 'xiao-ping-ping-342', true),
    ('ninety-nine-xiaoyatou-offspring-2023', 'mother', 'xiao-yatou', 'local.mother', 'Xiao Yatou / 小丫头', true),
    ('ning-ning-baixue-twin-2008', 'mother', 'bai-xue-shanghai-sixue-mother', 'local.mother', 'bai-xue-shanghai-sixue-mother', true),
    ('niu-niu-beijing-421', 'mother', 'yong-yong-beijing-245', 'local.parents', 'yong-yong-beijing-245', true),
    ('nong-nong-shenshuping', 'mother', 'lu-lu-nongnong-bounded-mother', 'local.mother_subject_resolution', 'lu-lu-nongnong-bounded-mother', true),
    ('pan-qing-1024', 'mother', 'xi-dou-shenshuping-bounded-mother', 'local.mother_subject_resolution', 'xi-dou-shenshuping-bounded-mother', true),
    ('pang-niu-wuhan-2016', 'mother', 'cui-cui-wuhan-lineage', 'local.mother', 'Cui Cui / 翠翠', true),
    ('pang-yuan-yanhui-twin-2022', 'mother', 'yan-hui-yaan-2016', 'local.mother_subject_resolution', 'yan-hui-yaan-2016', true),
    ('pei-pei-qinqin-twin-2022', 'mother', 'qin-qin-qinling-2013', 'local.mother_subject_resolution', 'qin-qin-qinling-2013', true),
    ('ping-ping-atlanta', 'mother', 'mao-mao-chengdu-2003', 'local.mother', 'mao-mao-chengdu-2003', true),
    ('ping-ping-guoguo-704', 'mother', 'guo-guo-jiajia-offspring-1996', 'local.mother_subject_resolution', 'guo-guo-jiajia-offspring-1996', true),
    ('po-atlanta-2010', 'father', 'yang-yang-atlanta', 'local.parents', 'yang-yang-atlanta', true),
    ('po-atlanta-2010', 'mother', 'lun-lun', 'local.parents', 'lun-lun', true),
    ('po-madrid', 'father', 'bing-xing', 'local.parents', 'bing-xing', true),
    ('po-madrid', 'mother', 'hua-zui-ba', 'local.parents', 'hua-zui-ba', true),
    ('qi-bao-chongqing-2021', 'father', 'lu-lin-ccrcgp-breeding-male', 'local.father', 'Lu Lin / 芦林', true),
    ('qi-bao-chongqing-2021', 'mother', 'hao-qi-chongqing-2013', 'local.mother', 'Hao Qi / 好奇', true),
    ('qi-lin-1179', 'mother', 'han-yuan-708', 'local.mother_subject_resolution', 'han-yuan-708', true),
    ('qi-qi-qinghe-twin-2015', 'mother', 'qing-he-fuzhou-lineage', 'local.mother_subject_resolution', 'qing-he-fuzhou-lineage', true),
    ('qi-qi-yancheng-764', 'mother', 'da-shuang-chengdu-foster-mother', 'local.mother_subject_resolution', 'da-shuang-chengdu-foster-mother', true),
    ('qi-ying-chongqing-2024', 'mother', 'hao-qi-chongqing-2013', 'local.mother', 'Hao Qi / 好奇', true),
    ('qi-zhen-chongqing-2021', 'father', 'lu-lin-ccrcgp-breeding-male', 'local.father', 'Lu Lin / 芦林', true),
    ('qi-zhen-chongqing-2021', 'mother', 'hao-qi-chongqing-2013', 'local.mother', 'Hao Qi / 好奇', true),
    ('qian-qian-2026-cub-a', 'mother', 'qian-qian-yaan', 'local.mother', 'qian-qian-yaan', true),
    ('qian-qian-2026-cub-b', 'mother', 'qian-qian-yaan', 'local.mother', 'qian-qian-yaan', true),
    ('qian-xi-qianqian-offspring-2024', 'mother', 'qian-qian-yaan', 'local.mother_subject_resolution', 'qian-qian-yaan', true),
    ('qiao-liang-qiaoqiao-twin-2016', 'mother', 'qiao-qiao-wild-rescued-860', 'local.mother_subject_resolution', 'qiao-qiao-wild-rescued-860', true),
    ('qiao-lin-qiaoqiao-twin-2019', 'mother', 'qiao-qiao-wild-rescued-860', 'local.mother_subject_resolution', 'qiao-qiao-wild-rescued-860', true),
    ('qiao-qiao-chengdu-2011', 'father', 'lin-lin-chengdu-breeding-male', 'local.father', 'Lin Lin / 琳琳', false),
    ('qiao-qiao-chengdu-2011', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('qiao-sen-qiaoqiao-twin-2019', 'mother', 'qiao-qiao-wild-rescued-860', 'local.mother_subject_resolution', 'qiao-qiao-wild-rescued-860', true),
    ('qiao-yi-qiaoqiao-twin-2016', 'mother', 'qiao-qiao-wild-rescued-860', 'local.mother_subject_resolution', 'qiao-qiao-wild-rescued-860', true),
    ('qin-chuan-zhuzhu-offspring-2008', 'father', 'ping-ping-qinchuan-sire', 'local.father_subject_resolution', 'ping-ping-qinchuan-sire', true),
    ('qin-mei-qinling', 'mother', 'qin-qin-qinling-2013', 'local.parents', 'qin-qin-qinling-2013', true),
    ('qin-qin-meiqing-twin-2016', 'father', 'shen-wei-tiantian-offspring', 'local.father_subject_resolution', 'shen-wei-tiantian-offspring', true),
    ('qin-qin-qinling-2013', 'mother', 'xin-xin-qinling-qinqin-bounded-mother', 'local.mother_subject_resolution', 'xin-xin-qinling-qinqin-bounded-mother', true),
    ('qin-xin-shuqin-daughter-2016', 'mother', 'shu-qin-yingying-daughter-2009', 'local.mother', 'shu-qin-yingying-daughter-2009', true),
    ('qin-xiu-qinling', 'mother', 'qin-qin-qinling-2013', 'local.parents', 'qin-qin-qinling-2013', true),
    ('qin-yun-qinling', 'mother', 'yong-yong-qinling', 'local.parents', 'yong-yong-qinling', true),
    ('qing-chong-yang-qinghe-twin-2020', 'mother', 'qing-he-fuzhou-lineage', 'local.mother', 'qing-he-fuzhou-lineage', true),
    ('qing-ci-bosi-twin-2022', 'mother', 'bo-si-tiantian-offspring', 'local.mother_subject_resolution', 'bo-si-tiantian-offspring', true),
    ('qing-hua-panqing-twin-2021', 'mother', 'pan-qing-1024', 'local.mother_subject_resolution', 'pan-qing-1024', true),
    ('qing-lu-panqing-twin-2021', 'mother', 'pan-qing-1024', 'local.mother_subject_resolution', 'pan-qing-1024', true),
    ('qing-qing-chengdu-early-lineage', 'mother', 'mei-mei-chengdu-founder-1972', 'local.mother_subject_resolution', 'mei-mei-chengdu-founder-1972', true),
    ('qing-qing-dujiangyan-2015', 'mother', 'yao-man-dujiangyan-qingqing-mother', 'local.mother', 'Yao Man / 姚蔓', true),
    ('qing-si-jiamei-twin-2025', 'mother', 'jia-mei-qingbao-mother', 'local.mother_subject_resolution', 'jia-mei-qingbao-mother', true),
    ('qing-yang-cancan-twin-2024', 'mother', 'can-can-shenshuping', 'local.mother', 'Can Can / 璨璨', true),
    ('qing-yun-jiamei-twin-2025', 'mother', 'jia-mei-qingbao-mother', 'local.mother_subject_resolution', 'jia-mei-qingbao-mother', true),
    ('qing-zai-jiamei-twin-2021', 'mother', 'jia-mei-qingbao-mother', 'local.mother_subject_resolution', 'jia-mei-qingbao-mother', true),
    ('qing-zhu-yu-qinghe-twin-2020', 'mother', 'qing-he-fuzhou-lineage', 'local.mother', 'qing-he-fuzhou-lineage', true),
    ('ran-ran-yiran-offspring-2017', 'mother', 'yi-ran-shuixiu-offspring-2012', 'local.mother_subject_resolution', 'yi-ran-shuixiu-offspring-2012', true),
    ('rong-shuo-chengdu-2023', 'mother', 'chuan-zai-beichuan-offspring-2018', 'local.mother_subject_resolution', 'chuan-zai-beichuan-offspring-2018', true),
    ('rong-xi-chuanzai-offspring-2025', 'mother', 'chuan-zai-beichuan-offspring-2018', 'local.mother_subject_resolution', 'chuan-zai-beichuan-offspring-2018', true),
    ('rong-yao-fuzhou', 'father', 'fu-fu-fuzhou-rongyao-father', 'local.father', 'Fu Fu / 福福', true),
    ('run-jiu-yuanrun-offspring-2018', 'mother', 'yuan-run-yuanyuan-offspring-2012', 'local.mother', 'yuan-run-yuanyuan-offspring-2012', true),
    ('run-yang-yuanrun-sibling-2023', 'mother', 'yuan-run-yuanyuan-offspring-2012', 'local.mother', 'yuan-run-yuanyuan-offspring-2012', true),
    ('run-ze-yuanrun-sibling-2023', 'mother', 'yuan-run-yuanyuan-offspring-2012', 'local.mother', 'yuan-run-yuanyuan-offspring-2012', true),
    ('sa-er-jiaozi-triplet-survivor-2013', 'mother', 'jiao-zi-bingbing-offspring-1995', 'local.mother', 'jiao-zi-bingbing-offspring-1995', true),
    ('shan-zai-aibang-twin-2017', 'mother', 'ai-bang-shirahama-2006', 'local.mother', 'ai-bang-shirahama-2006', true),
    ('shen-bin-lesheng-offspring-2009', 'mother', 'le-sheng-shenbin-mother', 'local.mother_subject_resolution', 'le-sheng-shenbin-mother', true),
    ('shen-wei-tiantian-offspring', 'father', 'xi-meng-tiantian-mate', 'local.father_name', 'Xi Meng', true),
    ('shen-wei-tiantian-offspring', 'mother', 'tian-tian-edinburgh', 'local.mother', 'tian-tian-edinburgh', true),
    ('sheng-lan-zhenzhen-twin-2021', 'mother', 'zhen-zhen', 'local.mother', 'zhen-zhen', true),
    ('sheng-yi', 'father', 'xing-xing-my', 'local.parents', 'xing-xing-my', true),
    ('sheng-yi', 'mother', 'liang-liang-my', 'local.parents', 'liang-liang-my', true),
    ('shin-shin', 'mother', 'ying-ying-sensen-bounded-mother', 'local.mother_subject_resolution', 'ying-ying-sensen-bounded-mother', true),
    ('shu-bao-qinqin-twin-2022', 'mother', 'qin-qin-qinling-2013', 'local.mother_subject_resolution', 'qin-qin-qinling-2013', true),
    ('shu-lan-susu-twin-1994', 'mother', 'su-su-chengdu-rescued-1983', 'local.mother', 'su-su-chengdu-rescued-1983', true),
    ('shu-qin-yingying-daughter-2009', 'mother', 'ying-ying-sensen-bounded-mother', 'local.mother_subject_resolution', 'ying-ying-sensen-bounded-mother', true),
    ('shuang-er-dashuang-offspring-2006', 'mother', 'da-shuang-chengdu-foster-mother', 'local.mother_subject_resolution', 'da-shuang-chengdu-foster-mother', true),
    ('shuang-hao-dashuang-offspring-2014', 'mother', 'da-shuang-chengdu-foster-mother', 'local.mother', 'da-shuang-chengdu-foster-mother', true),
    ('shuang-qing-dashuang-offspring-2008', 'mother', 'da-shuang-chengdu-foster-mother', 'local.mother', 'da-shuang-chengdu-foster-mother', true),
    ('shuang-xiong-dashuang-offspring-2016', 'mother', 'da-shuang-chengdu-foster-mother', 'local.mother', 'da-shuang-chengdu-foster-mother', true),
    ('shun-chang-yichang-twin-2021', 'mother', 'yi-chang-shuixiu-offspring-2012', 'local.mother_subject_resolution', 'yi-chang-shuixiu-offspring-2012', true),
    ('shun-shun-xiaoyatou-twin-2019', 'mother', 'xiao-yatou', 'local.mother', 'Xiao Ya Tou / 小丫头', true),
    ('si-jia-yabuli', 'father', 'ling-ling-chongqing-1995', 'local.parents', 'Ling Ling / 灵灵', false),
    ('si-jia-yabuli', 'mother', 'xi-mei-chengdu-lineage', 'local.parents', 'Xi Mei / 喜妹', false),
    ('si-yi-chengdu-2012', 'father', 'yong-yong-chengdu-breeding-male', 'local.father', 'Yong Yong / 勇勇', false),
    ('si-yi-chengdu-2012', 'mother', 'si-yuan-chengdu-2004', 'local.mother', 'si-yuan-chengdu-2004', true),
    ('si-yuan-chengdu-2004', 'father', 'shi-shi-chengdu-siyuan-father', 'local.father', 'Shi Shi / 师师', true),
    ('si-yuan-chengdu-2004', 'mother', 'qi-yuan-chengdu-1999', 'local.mother', 'qi-yuan-chengdu-1999', true),
    ('si-yuan-qiyuan-offspring-2004', 'father', 'shi-shi-chengdu-siyuan-father', 'local.parents', 'shi-shi-chengdu-siyuan-father', true),
    ('si-yuan-qiyuan-offspring-2004', 'mother', 'qi-yuan-chengdu-1999', 'local.parents', 'qi-yuan-chengdu-1999', true),
    ('tan-tan-kobe-unnamed-cub-2008', 'mother', 'tan-tan-kobe-1995', 'local.mother_subject_resolution', 'tan-tan-kobe-1995', true),
    ('tao-tao-caocao-offspring-2010', 'mother', 'cao-cao-hehe-bounded-mother', 'local.mother_subject_resolution', 'cao-cao-hehe-bounded-mother', true),
    ('tao-tao-sijia-twin-2006', 'father', 'ling-ling-chongqing-1995', 'local.father', 'ling-ling-chongqing-1995', true),
    ('tao-tao-sijia-twin-2006', 'mother', 'xi-mei-chengdu-lineage', 'local.mother', 'xi-mei-chengdu-lineage', true),
    ('ting-zai-tingting-offspring-2018', 'mother', 'ting-ting-huamei-offspring-2005', 'local.mother', 'ting-ting-huamei-offspring-2005', true),
    ('tong-tong-ueno-1986', 'father', 'fei-fei-ueno-1967', 'local.parents', 'fei-fei-ueno-1967', true),
    ('tong-tong-ueno-1986', 'mother', 'huan-huan-ueno-1972', 'local.parents', 'huan-huan-ueno-1972', true),
    ('wen-jing-chengdu', 'mother', 'wen-li-chengdu-2009', 'local.mother', 'Wen Li / 文莉', true),
    ('wen-wen-aling-offspring-2019', 'mother', 'a-ling-yeye-offspring-2008', 'local.mother_subject_resolution', 'a-ling-yeye-offspring-2008', true),
    ('wen-wen-wenli-offspring-2016', 'mother', 'wen-li-chengdu-2009', 'local.mother', 'wen-li-chengdu-2009', true),
    ('wen-xi-wenli-offspring-2024', 'mother', 'wen-li-chengdu-2009', 'local.mother', 'wen-li-chengdu-2009', true),
    ('wu-lin-wuhan-2019', 'mother', 'lin-bing', 'local.mother', 'Lin Bing / 林冰', true),
    ('wu-yi-chengdu-2006', 'father', 'lin-lin-chengdu-breeding-male', 'local.father', 'Lin Lin / 琳琳', false),
    ('wu-yi-chengdu-2006', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('xen-li-chapultepec-1980', 'father', 'pe-pe-chapultepec-1974', 'local.parents', 'pe-pe-chapultepec-1974', true),
    ('xen-li-chapultepec-1980', 'mother', 'ying-ying-chapultepec-1974', 'local.parents', 'ying-ying-chapultepec-1974', true),
    ('xi-dou-cub-2025', 'mother', 'xi-dou-shenshuping-bounded-mother', 'local.mother_subject_resolution', 'xi-dou-shenshuping-bounded-mother', true),
    ('xi-le-tianjin', 'father', 'lu-lu-beijing-fuxing-father', 'local.parents', 'Lu Lu / 芦芦', true),
    ('xi-le-tianjin', 'mother', 'xi-mei-chengdu-lineage', 'local.parents', 'Xi Mei / 喜妹', false),
    ('xi-xi-chongqing-296', 'father', 'qiang-qiang-chengcheng-bounded-sire', 'local.father_subject_resolution', 'qiang-qiang-chengcheng-bounded-sire', true),
    ('xi-xi-shuixiu-twin-2014', 'mother', 'shui-xiu-shenshuping', 'local.mother_subject_resolution', 'shui-xiu-shenshuping', true),
    ('xiang-lin-haizi-offspring-2009', 'mother', 'haizi-lele-hk-mother', 'local.mother_subject_resolution', 'haizi-lele-hk-mother', true),
    ('xiang-shan-xiangbing-offspring-2023', 'mother', 'xiang-bing-bingbing-offspring-2007', 'local.mother', 'xiang-bing-bingbing-offspring-2007', true),
    ('xiao-bao-yanhui-twin-2022', 'mother', 'yan-hui-yaan-2016', 'local.mother_subject_resolution', 'yan-hui-yaan-2016', true),
    ('xiao-chuan-xiaoyatou-twin-2015', 'mother', 'xiao-yatou', 'local.mother', 'Xiao Yatou / 小丫头', true),
    ('xiao-he-tao-zhuangmei-twin-2016', 'mother', 'zhuang-mei-baixue-twin-2008', 'local.mother', 'zhuang-mei-baixue-twin-2008', true),
    ('xiao-jiang-sushan-twin-2021', 'mother', 'su-shan-zhangnian-2011', 'local.mother_subject_resolution', 'su-shan-zhangnian-2011', true),
    ('xiao-jiao-jiaozi-offspring-2001', 'mother', 'jiao-zi-bingbing-offspring-1995', 'local.mother', 'jiao-zi-bingbing-offspring-1995', true),
    ('xiao-liwu', 'father', 'gao-gao', 'local.parents', 'gao-gao', true),
    ('xiao-liwu', 'mother', 'bai-yun', 'local.parents', 'bai-yun', true),
    ('xiao-lu-sushan-twin-2021', 'mother', 'su-shan-zhangnian-2011', 'local.mother_subject_resolution', 'su-shan-zhangnian-2011', true),
    ('xiao-ni-nini-twin-2015', 'mother', 'ni-ni-chengji-twin-2008', 'local.mother_name', 'Ni Ni / 妮妮', true),
    ('xiao-qiao-xiaoyatou-offspring-2012', 'mother', 'xiao-yatou', 'local.mother', 'Xiao Yatou / 小丫头', true),
    ('xiao-shuang-qingqing-twin-1997', 'mother', 'qing-qing-chengdu-early-lineage', 'local.mother', 'qing-qing-chengdu-early-lineage', true),
    ('xiao-xiao-chongqing-551', 'father', 'ling-ling-chongqing-1995', 'local.father_subject_resolution', 'ling-ling-chongqing-1995', true),
    ('xiao-xiao-chongqing-551', 'mother', 'xin-xing-chongqing-1982', 'local.mother_subject_resolution', 'xin-xing-chongqing-1982', true),
    ('xiao-ya-xiaoyatou-twin-2015', 'mother', 'xiao-yatou', 'local.mother', 'Xiao Yatou / 小丫头', true),
    ('xiao-ya-yalaoda-offspring-2014', 'mother', 'ya-lao-da-chengdu-lineage', 'local.mother_subject_resolution', 'ya-lao-da-chengdu-lineage', true),
    ('xiao-yue-malaysia', 'mother', 'shu-qin-yingying-daughter-2009', 'local.mother', 'shu-qin-yingying-daughter-2009', true),
    ('xin-yuan-843', 'mother', 'long-xin-516', 'local.mother_subject_resolution', 'long-xin-516', true),
    ('xin-yue-longgu-offspring-2003', 'father', 'pan-pan-baoxing', 'local.father', 'pan-pan-baoxing', true),
    ('xing-an-zhenzhen-twin-2017', 'mother', 'zhen-zhen', 'local.mother', 'zhen-zhen', true),
    ('xing-bao', 'father', 'bing-xing', 'local.parents', 'bing-xing', true),
    ('xing-bao', 'mother', 'hua-zui-ba', 'local.parents', 'hua-zui-ba', true),
    ('xing-fan-yaxing-offspring-2016', 'mother', 'ya-xing-chengdu-555', 'local.mother', 'ya-xing-chengdu-555', true),
    ('xing-hui-nantong-1032', 'mother', 'ya-xing-chengdu-555', 'local.mother', 'ya-xing-chengdu-555', true),
    ('xing-mei-yaxing-offspring-2011', 'father', 'yong-yong-chengdu-breeding-male', 'local.father_subject_resolution', 'yong-yong-chengdu-breeding-male', true),
    ('xing-mei-yaxing-offspring-2011', 'mother', 'ya-xing-chengdu-555', 'local.mother', 'ya-xing-chengdu-555', true),
    ('xing-qing-xingya-offspring-2019', 'mother', 'xing-ya-chengdu-female-2007', 'local.mother_subject_resolution', 'xing-ya-chengdu-female-2007', true),
    ('xing-qiu', 'mother', 'shu-qin-yingying-daughter-2009', 'local.mother', 'shu-qin-yingying-daughter-2009', true),
    ('xing-rui-xinghui-twin', 'mother', 'na-na-xinghui-mother', 'local.parents', 'Na Na', true),
    ('xing-xing-chongqing-2021', 'mother', 'mang-zai-chongqing-2011', 'local.mother', 'mang-zai-chongqing-2011', true),
    ('xing-xing-yanghua-1114', 'mother', 'yang-hua-junzu-offspring-2010', 'local.mother_subject_resolution', 'yang-hua-junzu-offspring-2010', true),
    ('xing-ye-caocao-twin-2019', 'mother', 'cao-cao-hehe-bounded-mother', 'local.mother_subject_resolution', 'cao-cao-hehe-bounded-mother', true),
    ('xiong-bang-shirahama-2001', 'father', 'eimei-shirahama', 'local.father', 'Eimei / 永明', true),
    ('xiong-bang-shirahama-2001', 'mother', 'mei-mei-chengdu-qiyuan-mother', 'local.mother', 'Mei Mei / 梅梅', true),
    ('xiu-he-xiuqiu-offspring-2024', 'mother', 'xiu-qiu-youyou-mother', 'local.mother_subject_resolution', 'xiu-qiu-youyou-mother', true),
    ('xiu-hua-chapultepec-1985', 'father', 'pe-pe-chapultepec-1974', 'local.parents', 'pe-pe-chapultepec-1974', true),
    ('xiu-hua-chapultepec-1985', 'mother', 'ying-ying-chapultepec-1974', 'local.parents', 'ying-ying-chapultepec-1974', true),
    ('xiu-yang-xingyue-2019', 'mother', 'shui-xiu-shenshuping', 'local.mother_subject_resolution', 'shui-xiu-shenshuping', true),
    ('xue-xue-sixue-twin-2012', 'mother', 'si-xue-shanghai-2006', 'local.mother_subject_resolution', 'si-xue-shanghai-2006', true),
    ('ya-guang-chengdu-lineage', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('ya-lao-da-chengdu-lineage', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('ya-lao-er-chengdu-lineage', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('ya-shuang-chengdu-lineage', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('ya-song-yali-offspring-2021', 'mother', 'ya-li-chengdu-2009', 'local.mother', 'ya-li-chengdu-2009', true),
    ('ya-wen-yanghua-twin-2024', 'mother', 'yang-hua-junzu-offspring-2010', 'local.mother_subject_resolution', 'yang-hua-junzu-offspring-2010', true),
    ('ya-xing-chengdu-555', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('ya-yun-chengdu-lineage', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('ya-zai-chengdu-lineage', 'mother', 'ya-ya-chengdu-1990', 'local.mother', 'ya-ya-chengdu-1990', true),
    ('ya-zhi-yali-offspring-2023', 'mother', 'ya-li-chengdu-2009', 'local.mother', 'ya-li-chengdu-2009', true),
    ('ya-zhu-yali-twin-2016', 'mother', 'ya-li-chengdu-2009', 'local.mother', 'ya-li-chengdu-2009', true),
    ('yan-hui-yaan-2016', 'mother', 'wang-jia-yaan-2007', 'local.mother', 'wang-jia-yaan-2007', true),
    ('yang-bang-chengdu-2010', 'father', 'eimei-shirahama', 'local.father', 'Eimei / 永明', true),
    ('yang-bang-chengdu-2010', 'mother', 'rauhin-shirahama', 'local.mother', 'Rauhin / 良浜', true),
    ('yang-yang-vienna', 'mother', 'ying-ying-sensen-bounded-mother', 'local.mother_subject_resolution', 'ying-ying-sensen-bounded-mother', true),
    ('yao-man-dujiangyan-qingqing-mother', 'mother', 'guo-guo-jiajia-offspring-1996', 'local.mother_subject_resolution', 'guo-guo-jiajia-offspring-1996', true),
    ('yao-yao-guoguo-offspring-2005', 'mother', 'guo-guo-jiajia-offspring-1996', 'local.mother_subject_resolution', 'guo-guo-jiajia-offspring-1996', true),
    ('yaya493-younger-twin-2006', 'mother', 'ya-ya-chongqing', 'local.mother_subject_resolution', 'ya-ya-chongqing', true),
    ('yi-bin-qiaoyi-twin-2021', 'mother', 'qiao-yi-qiaoqiao-twin-2016', 'local.mother_subject_resolution', 'qiao-yi-qiaoqiao-twin-2016', true),
    ('yi-chang-shuixiu-offspring-2012', 'mother', 'shui-xiu-shenshuping', 'local.mother_subject_resolution', 'shui-xiu-shenshuping', true),
    ('yi-lan-shuchang-yichang-twin-2021', 'mother', 'yi-chang-shuixiu-offspring-2012', 'local.mother_subject_resolution', 'yi-chang-shuixiu-offspring-2012', true),
    ('yi-ran-shuixiu-offspring-2012', 'mother', 'shui-xiu-shenshuping', 'local.mother', 'Shui Xiu / 水秀', true),
    ('yi-ren-qiaoyi-twin-2021', 'mother', 'qiao-yi-qiaoqiao-twin-2016', 'local.mother_subject_resolution', 'qiao-yi-qiaoqiao-twin-2016', true),
    ('yi-xing-yiyun-twin-2024', 'mother', 'yi-yun-yiyi-yixing-mother', 'local.mother_subject_resolution', 'yi-yun-yiyi-yixing-mother', true),
    ('yi-yi-huamei-twin-2018', 'mother', 'hua-mei', 'local.mother_subject_resolution', 'hua-mei', true),
    ('yi-yi-yiyun-twin-2024', 'mother', 'yi-yun-yiyi-yixing-mother', 'local.mother_subject_resolution', 'yi-yun-yiyi-yixing-mother', true),
    ('yin-ke-ximei-offspring-2009', 'father', 'lu-lu-beijing-fuxing-father', 'local.father_subject_resolution', 'lu-lu-beijing-fuxing-father', true),
    ('yin-ke-ximei-offspring-2009', 'mother', 'xi-mei-chengdu-lineage', 'local.mother', 'xi-mei-chengdu-lineage', true),
    ('ying-hua-beijing-lineage', 'mother', 'ying-ying-sensen-bounded-mother', 'local.mother_subject_resolution', 'ying-ying-sensen-bounded-mother', true),
    ('ying-mei-dengchigou-567', 'father', 'ling-ling-chongqing-1995', 'local.parents', 'Ling Ling / 灵灵', false),
    ('ying-mei-dengchigou-567', 'mother', 'ying-ying-sensen-bounded-mother', 'local.mother_subject_resolution', 'ying-ying-sensen-bounded-mother', true),
    ('yong-yong-chengdu-breeding-male', 'mother', 'shu-qing-chongqing-chengdu', 'local.mother', 'shu-qing-chongqing-chengdu', true),
    ('yong-yong-qinling', 'mother', 'lou-sheng-qinling', 'local.mother', 'lou-sheng-qinling', true),
    ('you-bang-shirahama-2012', 'mother', 'rauhin-shirahama', 'local.mother', 'rauhin-shirahama', true),
    ('you-you-chongqing-2006', 'father', 'ling-ling-chongqing-1995', 'local.father', 'ling-ling-chongqing-1995', true),
    ('you-you-chongqing-2006', 'mother', 'ya-ya-chongqing', 'local.mother', 'ya-ya-chongqing', true),
    ('you-you-haizi-twin-2017', 'father', 'yi-bao-rescued-661', 'local.father_subject_resolution', 'yi-bao-rescued-661', true),
    ('you-you-haizi-twin-2017', 'mother', 'haizi-lele-hk-mother', 'local.mother_subject_resolution', 'haizi-lele-hk-mother', true),
    ('you-you-shanghai-historic', 'father', 'lin-nan-chengdu-breeding-sire', 'local.father_subject_resolution', 'lin-nan-chengdu-breeding-sire', true),
    ('you-you-shanghai-historic', 'mother', 'ying-ying-sensen-bounded-mother', 'local.mother_subject_resolution', 'ying-ying-sensen-bounded-mother', true),
    ('you-you-ueno-1988', 'father', 'fei-fei-ueno-1967', 'local.parents', 'fei-fei-ueno-1967', true),
    ('you-you-ueno-1988', 'mother', 'huan-huan-ueno-1972', 'local.parents', 'huan-huan-ueno-1972', true),
    ('you-you-xiuqiu-offspring-2021', 'mother', 'xiu-qiu-youyou-mother', 'local.mother_subject_resolution', 'xiu-qiu-youyou-mother', true),
    ('yu-lei-cuicui-offspring-2017', 'mother', 'cui-cui-wuhan-lineage', 'local.mother', 'cui-cui-wuhan-lineage', true),
    ('yuan-meng', 'father', 'yuan-zi', 'local.parents', 'yuan-zi', true),
    ('yuan-meng', 'mother', 'huan-huan', 'local.parents', 'huan-huan', true),
    ('yuan-run-yuanyuan-offspring-2012', 'mother', 'yuan-yuan-chengdu-bingbing-offspring-2003', 'local.mother', 'yuan-yuan-chengdu-bingbing-offspring-2003', true),
    ('yuan-yuan-1294', 'father', 'wu-yang-719', 'local.father_subject_resolution', 'wu-yang-719', true),
    ('yuan-yuan-1294', 'mother', 'yao-man-dujiangyan-qingqing-mother', 'local.mother_subject_resolution', 'yao-man-dujiangyan-qingqing-mother', true),
    ('yuan-yuan-lousheng-twin-2014', 'mother', 'lou-sheng-qinling', 'local.mother_subject_resolution', 'lou-sheng-qinling', true),
    ('yuan-yue-yuanyuan-twin-2016', 'mother', 'yuan-yuan-chengdu-bingbing-offspring-2003', 'local.mother', 'yuan-yuan-chengdu-bingbing-offspring-2003', true),
    ('yuan-zhou-yuanyuan-twin-2010', 'mother', 'yuan-yuan-chengdu-bingbing-offspring-2003', 'local.mother', 'yuan-yuan-chengdu-bingbing-offspring-2003', true),
    ('yue-yue-longsheng-mother-404', 'mother', 'jia-jia-ocean-park', 'local.mother_subject_resolution', 'jia-jia-ocean-park', true),
    ('yue-yue-tingting-offspring-2015', 'father', 'lin-lin-chengdu-breeding-male', 'local.parents', 'Lin Lin / 琳琳', false),
    ('yue-yue-tingting-offspring-2015', 'mother', 'ting-ting-huamei-offspring-2005', 'local.parents', 'ting-ting-huamei-offspring-2005', true),
    ('yun-dou-xidou-cub', 'mother', 'xi-dou-shenshuping-bounded-mother', 'local.mother_subject_resolution', 'xi-dou-shenshuping-bounded-mother', true),
    ('yun-wen-yayun-twin-2018', 'mother', 'ya-yun-chengdu-lineage', 'local.mother', 'ya-yun-chengdu-lineage', true),
    ('yun-wu-yayun-twin-2018', 'mother', 'ya-yun-chengdu-lineage', 'local.mother', 'ya-yun-chengdu-lineage', true),
    ('yun-yun-shennongjia-706', 'mother', 'ying-ying-sensen-bounded-mother', 'local.mother_subject_resolution', 'ying-ying-sensen-bounded-mother', true),
    ('yun-zi', 'father', 'gao-gao', 'local.parents', 'gao-gao', true),
    ('yun-zi', 'mother', 'bai-yun', 'local.parents', 'bai-yun', true),
    ('zhan-wang-cuicui-offspring-2018', 'mother', 'cui-cui-wuhan-lineage', 'local.mother', 'cui-cui-wuhan-lineage', true),
    ('zhang-meng-zhangka-offspring-2014', 'father', 'bai-yang-623', 'local.father_subject_resolution', 'bai-yang-623', true),
    ('zhang-meng-zhangka-offspring-2014', 'mother', 'zhang-ka-sushan-mother', 'local.mother_subject_resolution', 'zhang-ka-sushan-mother', true),
    ('zhen-da-chengdu-2006', 'father', 'lin-lin-chengdu-breeding-male', 'local.father', 'Lin Lin / 琳琳', false),
    ('zhen-da-chengdu-2006', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('zhen-duo-yunnan', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('zhen-hao-chengdu-2010', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('zhen-lan-zhenzhen-twin-2021', 'mother', 'zhen-zhen', 'local.mother', 'zhen-zhen', true),
    ('zhen-qiao-chengdu-2010', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('zhen-rui-zhenxi-twin-2025', 'mother', 'zhen-xi', 'local.mother_subject_resolution', 'zhen-xi', true),
    ('zhen-sheng-yancheng-1092', 'mother', 'jin-xin-672', 'local.mother', 'jin-xin-672', true),
    ('zhen-zhen', 'father', 'gao-gao', 'local.parents', 'gao-gao', true),
    ('zhen-zhen', 'mother', 'bai-yun', 'local.parents', 'bai-yun', true),
    ('zhen-zhen-chengdu-2011', 'father', 'lin-lin-chengdu-breeding-male', 'local.father', 'Lin Lin / 琳琳', false),
    ('zhen-zhen-chengdu-2011', 'mother', 'qi-zhen-chengdu-1999', 'local.mother', 'qi-zhen-chengdu-1999', true),
    ('zhi-hua-zhizhi-offspring-2024', 'mother', 'zhi-zhi-yalaoda-offspring-2009', 'local.mother_subject_resolution', 'zhi-zhi-yalaoda-offspring-2009', true),
    ('zhi-lu-jinxin-twin-2018', 'mother', 'jin-xin-672', 'local.mother_subject_resolution', 'jin-xin-672', true),
    ('zhi-ma-zhizhi-twin-2017', 'mother', 'zhi-zhi-yalaoda-offspring-2009', 'local.mother_name', 'Zhi Zhi / 芝芝', true),
    ('zhi-shi-zhizhi-twin-2017', 'mother', 'zhi-zhi-yalaoda-offspring-2009', 'local.mother_name', 'Zhi Zhi / 芝芝', true),
    ('zhi-shu-zhizhi-offspring-2024', 'mother', 'zhi-zhi-yalaoda-offspring-2009', 'local.mother_subject_resolution', 'zhi-zhi-yalaoda-offspring-2009', true),
    ('zhi-yu-yayun-offspring-2022', 'mother', 'ya-yun-yali-twin-2016', 'local.mother', 'ya-yun-yali-twin-2016', true),
    ('zhong-zhong-zhangka-twin-2022', 'mother', 'zhang-ka-sushan-mother', 'local.mother_subject_resolution', 'zhang-ka-sushan-mother', true),
    ('zhu-zhu-chengdu-373', 'mother', 'cheng-cheng-chengdu-matriarch-1985', 'local.mother_subject_resolution', 'cheng-cheng-chengdu-matriarch-1985', true),
    ('zhuang-mei-baixue-twin-2008', 'mother', 'bai-xue-shanghai-sixue-mother', 'local.mother', 'bai-xue-shanghai-sixue-mother', true),
    ('zi-lu-yayun-offspring-2024', 'mother', 'ya-yun-yali-twin-2016', 'local.mother', 'ya-yun-yali-twin-2016', true),
    ('zi-rui-ruirui-offspring-2023', 'mother', 'rui-rui-dujiangyan-2017', 'local.mother_subject_resolution', 'rui-rui-dujiangyan-2017', true)
) as r(child, parent_role, parent, field_key, written, sure)
join panda.slugs child on child.slug = r.child
join panda.slugs parent on parent.slug = r.parent
join panda.fact_conclusions c
  on c.panda_id = child.panda_id and c.field_key = r.field_key and c.is_current
  and c.status in ('confirmed', 'provisional')
  and position(r.written in c.value_json::text) > 0
where child.panda_id <> parent.panda_id
  and exists (
    select 1
    from panda.fact_conclusion_assertions ca
    join panda.fact_assertion_sources s on s.assertion_id = ca.assertion_id and s.stance = 'supports'
    where ca.conclusion_id = c.conclusion_id
  )
  and not exists (
    select 1 from lineage.parentage_assertions known
    where known.child_id = child.panda_id and known.parent_role = r.parent_role
      and (known.status = 'confirmed' or known.parent_id = parent.panda_id)
  );

insert into lineage.parentage_assertions (assertion_id, child_id, parent_id, parent_role, status, reviewed_at)
select assertion_id, child_id, parent_id, parent_role, status, last_verified_on
from recorded_parents;

insert into lineage.parentage_assertion_sources (assertion_id, source_id)
select distinct r.assertion_id, s.source_id
from recorded_parents r
join panda.fact_conclusion_assertions ca on ca.conclusion_id = r.conclusion_id
join panda.fact_assertion_sources s on s.assertion_id = ca.assertion_id and s.stance = 'supports';

create temporary table birth_dates on commit drop as
select c.conclusion_id, c.panda_id, r.slug, r.wrong, r.birth_date, r.certainty, c.conclusion_version,
  known.conclusion_id as known_id, known.last_verified_on
from (
  values
    ('ya-ya-qinling', '2023-08-14', '2009-09-04', 'confirmed', 'local.birth_date_current_registry_confirmation'),
    ('hong-xi-lanzhou-sire-2025', '2025-09-19', '2016-08-04', 'provisional',
      'local.individual_media_identity_bundle_2026_07_31_round709_728'),
    ('ling-ling-smithsonian-1972', '1983-07-21', null, null, null)
) as r(slug, wrong, birth_date, certainty, known_field)
join panda.slugs s on s.slug = r.slug
join panda.fact_conclusions c
  on c.panda_id = s.panda_id and c.field_key = 'birth_date' and c.is_current and c.value_json = to_jsonb(r.wrong)
left join panda.fact_conclusions known
  on known.panda_id = s.panda_id and known.field_key = r.known_field and known.is_current
  and position(r.birth_date in known.value_json::text) > 0;

update panda.fact_assertions a
set lifecycle_state = 'superseded'
from birth_dates b
where a.panda_id = b.panda_id and a.lifecycle_state = 'active'
  and ((a.field_key = 'birth_date' and a.value_json = to_jsonb(b.wrong))
    or (a.field_key = 'birth_date_precision' and b.known_id is null));

update panda.fact_conclusions c
set is_current = false
from birth_dates b
where c.panda_id = b.panda_id and c.is_current
  and (c.field_key = 'birth_date' or (c.field_key = 'birth_date_precision' and b.known_id is null));

insert into panda.fact_assertions (assertion_id, panda_id, field_key, value_json, certainty, last_verified_on)
select 'pa:record:' || slug || ':birth_date', panda_id, 'birth_date', to_jsonb(birth_date), certainty, last_verified_on
from birth_dates where known_id is not null;

insert into panda.fact_assertion_sources (assertion_id, source_id, stance)
select distinct 'pa:record:' || b.slug || ':birth_date', s.source_id, 'supports'
from birth_dates b
join panda.fact_conclusion_assertions ca on ca.conclusion_id = b.known_id
join panda.fact_assertion_sources s on s.assertion_id = ca.assertion_id and s.stance = 'supports';

with concluded as (
  insert into panda.fact_conclusions (
    panda_id, field_key, value_json, status, last_verified_on, superseded_values_json, conclusion_version
  )
  select panda_id, 'birth_date', to_jsonb(birth_date), certainty, last_verified_on, jsonb_build_array(wrong), conclusion_version + 1
  from birth_dates where known_id is not null
  returning conclusion_id, panda_id
)
insert into panda.fact_conclusion_assertions (conclusion_id, assertion_id)
select concluded.conclusion_id, 'pa:record:' || b.slug || ':birth_date'
from concluded join birth_dates b using (panda_id);

update panda.fact_assertions a
set lifecycle_state = 'superseded'
from panda.slugs s
where s.slug = 'ai-bang-shirahama-2006' and a.panda_id = s.panda_id
  and a.field_key = 'death_date' and a.value_json = to_jsonb('2016-05-10'::text) and a.lifecycle_state = 'active';

update panda.fact_conclusions c
set is_current = false
from panda.slugs s
where s.slug = 'ai-bang-shirahama-2006' and c.panda_id = s.panda_id
  and c.field_key = 'death_date' and c.value_json = to_jsonb('2016-05-10'::text) and c.is_current;

select panda.merge_panda(retired, survivor)
from (
  values
    ('cheng-lan', 'cheng-lan-chengda-twin-2017'),
    ('da-mei-changsha', 'da-mei-chengda-twin-2017'),
    ('fu-long', 'fu-long-vienna-2007'),
    ('qi-fu-changsha', 'qi-fu-chengdu-2008'),
    ('jing-liang-fuzhou', 'jing-liang'),
    ('yang-bang-chengdu-2010', 'youhin-female-2010-shirahama'),
    ('lun-hui-meilun-offspring-2021', 'lun-hui'),
    ('mei-mei-chengdu-qiyuan-mother', 'meimei-shirahama'),
    ('ni-ke', 'ni-ke-nini-twin-2017'),
    ('ni-na', 'ni-na-nini-twin-2017'),
    ('qi-guo-xining', 'qi-guo-chengdu-2016'),
    ('sheng-lan-shenshuping', 'sheng-lan-zhenzhen-twin-2021'),
    ('ya-li', 'ya-li-chengdu-2009'),
    ('xiong-bang-shirahama-2001', 'yuhin-male-2001-shirahama'),
    ('ya-song', 'ya-song-yali-offspring-2021'),
    ('yang-yang', 'yang-yang-atlanta'),
    ('you-bang-shirahama-2012', 'yuhin-female-2012-shirahama'),
    ('zhi-ma-zhizhi-twin-2017', 'zhi-ma'),
    ('zhi-shi-zhizhi-twin-2017', 'zhi-shi'),
    ('feng-bang-japan', 'fuhin-shirahama'),
    ('aihin-shirahama', 'ai-bang-shirahama-2006'),
    ('qing-zhu-yu-qinghe-twin-2020', 'zhu-yu-madrid')
) as pairs(retired, survivor);

commit;
