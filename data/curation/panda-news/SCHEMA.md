# 熊猫近况 curation

`panda-news.json` is the editable source for 近况 in the app and on the website: what happened to a panda lately. CI validates
it on every pull request; after merge the `curation.content` batch writes it into the database
([content entry](../../../docs/runbooks/content-entry.md)).

```json
{
  "id": "2026-12-15-rui-bao-hui-bao-return",
  "status": "draft",
  "pandaSlugs": ["<panda slug>"],
  "happenedOn": "YYYY-MM-DD",
  "title": "<12 characters or fewer>",
  "line": "<40 characters or fewer>",
  "en": { "title": "<48 characters or fewer>", "line": "<160 characters or fewer>" },
  "ongoing": true,
  "count": { "label": "回国", "since": "YYYY-MM-DD", "days": 30 },
  "photos": [{ "url": "https://www.zhipanda.com/panda-news/<file>.webp", "pandaSlug": "<who is in it>", "credit": "<who took it>" }],
  "sourceUrl": "https://<the page it was read on>",
  "sourcePublisher": "<who published that page>",
  "publishedOn": "YYYY-MM-DD",
  "updatedAt": "YYYY-MM-DDTHH:MM:SS+08:00"
}
```

Rules:
- One entry is one thing that happened, on `happenedOn`. The first panda stands for all in the app.
- The source is the panda's zoo or base, its verified account, or a news organisation that names the panda. No fan posts and no reposts by strangers.
- `title` and `line` are our own words and say only what the source says. Nobody corrects them when it is over, so they must stay true: "住进隔离圈舍，至少 30 天", never "正在隔离".
- `line` stands under the name of the panda. It does not name it again or call it 它: the entry may be about two.
- `en` says the same for the English website. Without it that page shows the Chinese words.
- `ongoing` is for what goes on for a while. The app shows it first for `count.days`, or 30 days without them.
- `count` counts the days, as in 回国第 13 天; `days` is how long it takes at least, where that was announced, else `null`. Without anything to count `count` is `null`.
- `photos` are of that day and of a panda the entry names, made 1000 to 1400 px wide and put into `apps/web/public/panda-news/`. Without such a photo the list is empty: the app does not show an older one as news.
- `updatedAt` is when the entry was last checked against the source.
- Set `status` to `published` after you have opened `sourceUrl` and it matches. One person checking is enough.
- Give the file a new `version` whenever its content changes.

```
python3 scripts/curation/validate_panda_news.py
```
