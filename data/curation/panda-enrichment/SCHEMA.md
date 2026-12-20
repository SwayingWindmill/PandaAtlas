# 头部大熊猫档案补全（Panda Enrichment）

`data/curation/panda-enrichment/top-pandas.json` 用于把经过一手官方来源核验的核心大熊猫档案字段、当前主常驻场馆与确认血统批量写入数据库。CI 会通过 `scripts/curation/validate_panda_enrichment.py` 校验格式和引用；合并到 `main` 后按顺序执行批处理写入生产数据库。

## 结构说明

```json
{
  "version": "2026.11.22.1",
  "updatedAt": "2026-11-22T18:00:00+08:00",
  "sources": [
    {
      "key": "samsung-2025-birthday",
      "publisher": "Samsung C&T Newsroom",
      "title": "Bamboo, Cake, and Goodbyes: A Final Birthday Bash for Everland’s Twin Pandas",
      "url": "https://news.samsungcnt.com/en/features/resort/2025-07-bamboo-cake-and-goodbyes-a-final-birthday-bash-for-everlands-twin-pandas/",
      "publishedOn": "2025-07-15",
      "lastVerifiedOn": "2026-11-22",
      "languageTag": "en",
      "accessState": "accessible",
      "evidenceTier": "primary",
      "publicSummary": "确认瑞宝、辉宝生于 2023-07-07，爱宝生日为 7 月 13 日，福宝为 7 月 20 日，乐宝为 7 月 28 日。"
    }
  ],
  "items": [
    {
      "pandaSlug": "le-bao",
      "facts": [
        {
          "fieldKey": "birth_date",
          "value": "2012-07-28",
          "certainty": "confirmed",
          "lastVerifiedOn": "2026-11-22",
          "sourceKeys": ["samsung-2023-twins", "samsung-2025-birthday"]
        }
      ],
      "currentResidency": {
        "placeSlug": "everland",
        "startOn": "2016-01-01",
        "startPrecision": "year",
        "status": "confirmed",
        "lastVerifiedOn": "2026-11-22",
        "sourceKeys": ["samsung-2023-twins"]
      },
      "lineage": {
        "mother": {
          "parentSlug": "ai-bao",
          "status": "confirmed",
          "reviewedOn": "2026-11-22",
          "sourceKeys": ["samsung-2023-twins"]
        }
      },
      "lifeEvents": [
        {
          "eventKey": "arrive-everland-2016",
          "eventType": "arrival",
          "eventStatus": "completed",
          "occurredPrecision": "day",
          "occurredOn": "2016-03-03",
          "toPlaceSlug": "everland",
          "summary": "乐宝抵达韩国爱宝乐园。",
          "sourceKeys": ["samsung-2023-twins"]
        }
      ]
    }
  ]
}
```

## 约束与来源规则

- `pandaSlug` 与 `lineage.*.parentSlug` 必须是已发布目录（`data/curation/learning/published-pandas.json`）中的规范 `slug`，且不能自指或父母相同。
- `currentResidency.placeSlug` 必须是 `data/curation/institutions/institutions.json` 中已策划的场馆（`facility`）`slug`。
- `facts[].fieldKey` 仅允许 `sex`、`birth_date`、`birth_date_precision`、`life_status`、`death_date`、`birthplace`。写入精确到日（`YYYY-MM-DD`）的 `birth_date` 且未显式指定 `birth_date_precision` 时，批处理会自动补齐 `birth_date_precision = "day"`。
- `currentResidency.startPrecision` 为 `unknown` 时，`startOn` 必须省略或为 `null`；其余精度下 `startOn` 必须为合法 `YYYY-MM-DD`。批处理写入前会自动结束或裁断同一只熊猫身上冲突的既有 `primary` 旅居记录，避免触发时间区间互斥约束。`life_status` 为 `deceased` 的条目不得设置开放式 `currentResidency`。
- `lifeEvents`（可选）：每条事件的 `eventKey` 在同一只熊猫内唯一，且符合 `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`，导入后对应 `event_id = "ev:panda-enrichment:<pandaSlug>:<eventKey>"` 并以 `participant_role = "subject"` 关联该熊猫。`eventType` 仅允许 `birth`、`arrival`、`transfer`、`return`、`naming`、`public_debut`、`selection`、`announcement`、`observation`、`death`；`eventStatus` 仅允许 `announced`、`completed`、`cancelled`、`disputed`。`occurredPrecision` 为 `unknown` 时 `occurredOn` 必须省略或为 `null`，其余精度下 `occurredOn` 必须为合法 `YYYY-MM-DD`。可选的 `fromPlaceSlug` / `toPlaceSlug` 必须引用 `institutions.json` 中的场馆（`facility`）`slug` 且两者同时非空时不能相同。`summary` 为去首尾空白后 1–300 字符的非空文本，`sourceKeys` 为引用已声明来源的非空数组。
- **仅允许官方来源**：园方/繁育基地官网、国家林草局/熊猫中心官网、省市/特区政府公告、官方机构媒体室的 `https://` 直链，以及中央和省级官方媒体（如新华网、央视网与熊猫频道、人民网、中新网、央广网、四川日报）的报道直链。媒体报道必须在正文里点名这只熊猫和所在场馆；`evidenceTier` 写 `secondary`，`publisher` 写原始媒体，政府网站转载的写「原始媒体（转载方转载）」。禁止维基百科、粉丝站、自媒体、商业门户及搜索跳转链接。因 Cloudflare 防护返回 403 的官网页面（如 `zooatlanta.org`）需标注 `"accessState": "restricted"`。

## 生产发布顺序

1. 运行 `curation.content`（`data/curation/institutions/institutions.json`），确保所有目标场馆 `place.places` 已入库。
2. 运行 `curation.content`（`data/curation/panda-enrichment/top-pandas.json`），写入来源、核心事实、主常驻场馆与血统。
3. 运行 `release.publish`，生成并激活新的内容发布版本，刷新公开投影与 `listing_facts`。
4. 运行 `curation.guess-questions`，基于新发布版本重新生成包含 `"hard"` 难度的猜熊猫题库。

```bash
python scripts/curation/validate_panda_enrichment.py
```

## 照片授权台账（`photos.json`）

`data/curation/panda-enrichment/photos.json` 记录头部熊猫的开放授权照片，一张照片一条。它是授权台账：商用前按 `commercialUse` 筛选即可。CI 用 `scripts/curation/validate_panda_photos.py` 校验。

| 字段 | 说明 |
|---|---|
| `pandaSlug` | 已发布目录（`data/curation/learning/published-pandas.json`）里的规范 `slug` |
| `sourceUrl` | 照片在 Wikimedia Commons 的文件页 |
| `assetUrl` | `upload.wikimedia.org` 上的原图 |
| `author` / `credit` | 作者，以及 App 里显示的署名（如 `O01326 / Wikimedia Commons`） |
| `licenseId` / `licenseUrl` | 授权，只收 CC0、公有领域、CC BY、CC BY-SA；NC 可以收但 `commercialUse` 必须为 `false`；ND 和无法核实的授权一律不收 |
| `commercialUse` | 授权是否允许商用，必须与 `licenseId` 一致 |
| `checkedOn` | 核对授权的日期 |
| `identityEvidence` | 来源页里点名这只熊猫的原文或说明；合影要写明 |
| `altZh` / `altEn` | 中英文说明 |

规则：

- 来源页的标题、描述或分类必须点名这只熊猫，并且时间、场馆与这只熊猫的档案一致。同名熊猫（如香港新旧两只安安、佳佳）最容易认错。
- 拿不准、只能靠猜的照片不收，记在 `.audit/panda-photos.tsv`。
- 不收水印图、社交媒体转载、AI 生成或修改过的照片。
- 已经发布的照片不要重复登记。

合并后由批处理操作 `media.import-photos` 导入：每张照片转成 1200 px WebP 上传到媒体桶，写入 `media.assets`（带授权字段）并关联到熊猫。同一来源页只导入一次，重跑不会重复。之后跑 `release.publish` 才会上线。
