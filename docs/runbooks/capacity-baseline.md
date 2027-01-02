# 后端容量基线与压测指南 (`capacity-baseline.md`)

本文档记录 `zhipanda-v2-api` 的生产运行时连接约束、[load-test-api.mjs](../../scripts/development/load-test-api.mjs) 的安全压测方法、本机 NestJS 实测基线，以及上线前的缓存优化与 Supabase 扩容阈值。

## 1. 生产拓扑与连接约束（基于当前代码事实）

1. **Worker 地域固定与连接模式**（见 `services/api/cloudflare.config.ts`）：
   - Worker 名称为 `zhipanda-v2-api`，绑定域名 `api.zhipanda.com`，通过 `placement: { region: "aws:ap-northeast-1" }` 固定部署在东京区域（紧邻同区 Supabase Postgres）。
   - `DATABASE_CONNECTION_MODE` 为 `"hyperdrive"`，绑定 `HYPERDRIVE`，并每 15 分钟触发一次 `scheduled` 任务（`*/15 * * * *`）。
   - Cloudflare 限流绑定分为 3 个独立命名空间：`ASK_RATE_LIMIT`（每 60 秒 5 次）、`WRITE_RATE_LIMIT`（每 60 秒 60 次）与 `SENSITIVE_RATE_LIMIT`（每 60 秒 5 次）；`ASK_GLOBAL_DAILY_CAP` 为 `30`。
2. **每请求短池与 Hyperdrive 5 连接上限**（见 `services/api/worker/index.mjs` 与 `services/api/src/platform/database/database.service.ts`）：
   - `worker/index.mjs` 对每个 HTTP 请求调用 `database.withRequest(bindings.HYPERDRIVE.connectionString, ...)`。
   - `DatabaseService.withRequest()` 在 `AsyncLocalStorage` 中为该请求创建 `new pg.Pool(..., max = 1, min = 0)` 和 `Kysely` 实例，并在 `finally` 中执行 `await db.destroy()`；代码注释明确说明 Hyperdrive origin 上限为 **5 个连接**（单请求单连接，以容纳多请求并发重叠）。
   - `services/api/src/platform/config/app-config.ts` 默认数据库连接超时参数：`DB_POOL_MAX=1`（允许范围 1–10）、`DB_CONNECTION_TIMEOUT_MS=5000`、`DB_IDLE_TIMEOUT_MS=10000`、`DB_MAX_LIFETIME_SECONDS=300`、`DB_STATEMENT_TIMEOUT_MS=10000`、`DB_IDLE_TRANSACTION_TIMEOUT_MS=5000`。
   - 并发隔离行为由 `services/api/test/database-concurrency.spec.ts` 验证。
3. **缓存命中路径 vs 直连 Postgres 路由**（截至 `8ddaf34e`，含 `#974`、`#1000`、`#1004`）：
   - **`PublicReadCache` 实例内存代际缓存（热命中不占用 Postgres 连接）**（见 `services/api/src/modules/public-read/infrastructure/public-read-cache.ts` 与 `services/api/src/modules/public-read/infrastructure/caching-public-read.repository.ts`）：`/api/v2/release`、`/api/v2/pandas`、`/api/v2/pandas/:slug`、`/api/v2/places`、`/api/v2/places/:slug`、`/api/v2/institutions`、`/api/v2/institutions/:slug`、`/api/v2/lineage`、`/api/v2/residencies`、`/api/v2/life-events`、`/api/v2/evidence/:sourceId`、`/api/v2/stats`（以及内部读取 `corpusVersion`、`getPandaSummary`）。通过代际键缓存，同一实例里同时到来的同键读取只查一次（`RequestSafeLoads`：其他请求用自己的计时器等结果，不等别的请求的 promise，等 2 秒没有就自己查）；Kysely 在首次执行 SQL 前不会向 `pg.Pool` 借连接，命中时不消耗 Hyperdrive 的 5 连接配额。
     - `#974` 起，`PublicReadCache` 增加 LRU 容量上限（默认 `maxEntries = 512`）与键长上限（默认 `maxKeyLength = 256`，超长直接回源不缓存），并且**仅缓存 `result.kind === "ok"`**，不再保留 `not_found` 或 `unavailable` 结果。
     - `CachingPublicReadRepository` 的结果另存一份在 Cache API（同一 PoP 的所有实例共用），键包含内容代际和 Worker 版本。生产上一个实例平均只处理约 17 次请求，只靠实例内存时一天约 5,000 次冷启动会各自重查一遍（2026-12-29 因此用完 Hyperdrive 免费档每天 100,000 次查询）。
     - 「当前是哪个内容代际」的答案也在 Cache API 里存 15 秒，同一 PoP 的实例共用，新实例不必各查一次。有效期从那次查询开始时算起，所以新鲜度上限仍是 15 秒。
     - `listPandaCovers`（`/api/v2/panda-covers`）一次读出全部封面，只占一条缓存，再按请求的 ID 挑选；不按 ID 组合缓存，匿名调用方无法放大实例内存。`getDeliverableCorpusSources()` 不缓存。
   - **`CachedCatalogReader` 实例内存短 TTL 缓存**（`#1000`，见 `services/api/src/modules/catalog/infrastructure/cached-catalog-reader.ts` 与 `services/api/src/modules/catalog/catalog.module.ts`）：对 `PostgresJsonCatalogStore` 的 4 张只读 JSON 目录表（`learning.catalog`、`place.comparison_catalog`、`place.overseas_status_catalog`、`place.venue_news_catalog`）做已校验投影缓存，默认 TTL **60 秒**（由 `CATALOG_CACHE_TTL_SECONDS` 配置，允许 `0–3600`），不共用没读完的读取（见 #1066）、仅缓存非空行，并注册到 `PublicCacheConsumerService.registerInvalidator()` 随发布变更失效。因此 `/api/v2/learning`、`/api/v2/comparisons`、`/api/v2/overseas-status` 在热命中期间不再占连接；`/api/v2/venue-news` 仅缓存静态目录 `place.venue_news_catalog`，其合并的实时官方动态查询 `news.listPublishedOfficialVenueNews(institution)` **仍未缓存**。
   - **`PopularityApplication.popular()` 短 TTL 缓存**（`#1004`，见 `services/api/src/modules/popularity/application/popularity.application.ts` 与 `services/api/src/modules/popularity/popularity.module.ts`）：`/api/v2/popular-pandas` 在复用缓存熊猫列表基础上，增加隔离级 TTL 缓存（默认 **60 秒**，注入 `config.catalogCacheTtlSeconds * 1_000`），仅在 `pandas.kind === "ok"` 时写入缓存。
   - **仍直连 Postgres 的路由**：`/api/v2/venue-news` 中的实时官方动态查询、`/api/v2/news`、`/api/v2/updates`、`/ready`、`/api/v2/games/*` 及所有需要鉴权的 `/api/v2/me/*` 路由。

## 2. 压测脚本用法与安全护栏 (`scripts/development/load-test-api.mjs`)

脚本默认仅允许针对回环地址（`127.0.0.1`、`localhost`、`::1`）运行。对非回环主机目标必须在明确授权后**同时**传入 `--allow-remote --confirm-host <exact-hostname>`，否则拒绝执行，防止误打线上生产环境。

```bash
# 查看参数说明
node scripts/development/load-test-api.mjs --help

# 1) 纯缓存命中场景（需先确保本地 API 已启动）
node scripts/development/load-test-api.mjs --base-url http://127.0.0.1:3001 --scenario public-cached --concurrency 1,5,10,20 --requests 100 --warmup 10 --format markdown

# 2) 纯直连 Postgres 场景（观测 >5 并发后的排队拐点）
node scripts/development/load-test-api.mjs --base-url http://127.0.0.1:3001 --scenario public-db-uncached --concurrency 1,5,10,20 --requests 100 --warmup 5 --format markdown

# 3) 上线混合流量场景（未传 token 时平滑交错 75% 缓存读 + 25% 查库读；传 --bearer-token 时按 70% / 20% / 10% 交错）
node scripts/development/load-test-api.mjs --base-url http://127.0.0.1:3001 --scenario mixed-launch --concurrency 1,5,10,20 --requests 100 --warmup 10 --format markdown

# 4) 已登录个人中心读取压测
node scripts/development/load-test-api.mjs --base-url http://127.0.0.1:3001 --scenario authenticated-read --bearer-token "<JWT>" --concurrency 1,5,10 --requests 50 --format markdown
```

## 3. 本机 NestJS 实测基线（回环模拟，非生产实测）

> **测试条件说明**：以下历史基线采自 `#974`、`#1000`、`#1004` 合并前，在开发机 Windows 回环端口运行完整编译版 `@zhipanda/api` NestJS 应用（`createApplication()` + `DatabaseService.withRequest()` + `PublicReadCache` + `Kysely`），但在数据库驱动边界使用 **5 槽位信号量**模拟 Hyperdrive 5 连接上限，并为每次 SQL 查询注入 `15ms` 延迟（受 Windows 默认约 `15.6ms` 定时器粒度影响，单次模拟查询实际落点约 `30ms`）。**本数据用于验证缓存旁路效应与 >5 并发排队拐点，不代表真实东京 Cloudflare Worker ↔ Supabase Postgres 的网络/磁盘 I/O 与生产吞吐。** 新基线下 `/api/v2/learning`、`/api/v2/comparisons`、`/api/v2/overseas-status`、`/api/v2/popular-pandas` 热命中已不再查库，`/api/v2/panda-covers` 改为回源查库。

### 3.1 `public-cached`（先预热 10 次后，每档 100 请求）

- 实测总 DB 查询次数（不含预热）：**0 次**，峰值并发 DB 槽位占用：**0 / 5**。

| Concurrency | Requests | 2xx | 429 | 4xx | 5xx | Errors | RPS | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 100 | 100 | 0 | 0 | 0 | 0 | 1585.85 | 0.54 | 0.94 | 1.28 | 4.18 |
| 5 | 100 | 100 | 0 | 0 | 0 | 0 | 1540.71 | 2.78 | 5.08 | 5.61 | 5.62 |
| 10 | 100 | 100 | 0 | 0 | 0 | 0 | 1639.83 | 5.29 | 10.52 | 12.38 | 12.77 |
| 20 | 100 | 100 | 0 | 0 | 0 | 0 | 1769.4 | 10.37 | 16.03 | 21.47 | 21.65 |

### 3.2 `public-db-uncached`（先预热 5 次后，每档 100 请求）

- 实测总 DB 查询次数（不含预热）：**400 次**，峰值并发 DB 槽位占用：**5 / 5**。
- 拐点观测：并发 1→5 时中位延迟保持在 `30.79ms -> 30.98ms`，吞吐近线性扩展至 `165.23 RPS`；超过 5 连接上限后，并发 10 的 p99 跳升至 `46.27ms`，并发 20 的 p50 升至 `61.87ms`（p95 达 `77ms`），RPS 在约 `293 RPS` 处见顶。

| Concurrency | Requests | 2xx | 429 | 4xx | 5xx | Errors | RPS | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 100 | 100 | 0 | 0 | 0 | 0 | 34.84 | 30.79 | 31.86 | 32.28 | 34.46 |
| 5 | 100 | 100 | 0 | 0 | 0 | 0 | 165.23 | 30.98 | 32.24 | 32.53 | 32.57 |
| 10 | 100 | 100 | 0 | 0 | 0 | 0 | 281.01 | 31.3 | 45.82 | 46.27 | 46.27 |
| 20 | 100 | 100 | 0 | 0 | 0 | 0 | 293.48 | 61.87 | 77 | 77.36 | 77.37 |

### 3.3 `mixed-launch`（75% 缓存路由 + 25% 查库路由平滑交错，每档 100 请求）

- 实测总 DB 查询次数（不含预热）：**100 次**（精确对应 25% 的未缓存请求），峰值并发 DB 槽位占用：**5 / 5**。
- 在 `c=20` 的分路由统计中，6 个缓存读路由（`/api/v2/pandas/bao-li`、`/api/v2/pandas`、`/api/v2/places`、`/api/v2/institutions`、`/api/v2/release`、`/api/v2/stats`）p50 维持在 `3.34ms–3.45ms`，而 `/api/v2/popular-pandas`、`/api/v2/updates`、`/api/v2/venue-news`、`/api/v2/overseas-status`、`/api/v2/comparisons`、`/api/v2/learning` 与 `/ready` 的 p50 集中在 `24.96ms–56.46ms`、p95 达 `50.42ms–79.02ms`。

| Concurrency | Requests | 2xx | 429 | 4xx | 5xx | Errors | RPS | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 100 | 100 | 0 | 0 | 0 | 0 | 128.65 | 0.53 | 30.11 | 30.52 | 30.92 |
| 5 | 100 | 100 | 0 | 0 | 0 | 0 | 644.89 | 1.19 | 29.71 | 30.57 | 31.25 |
| 10 | 100 | 100 | 0 | 0 | 0 | 0 | 1077.33 | 1.38 | 32.41 | 40.99 | 41.11 |
| 20 | 100 | 100 | 0 | 0 | 0 | 0 | 932.52 | 4.07 | 56.46 | 77.1 | 79.02 |

### 3.4 生产环境与本机实测的关键差异

- Cloudflare Workers 会拉起多个隔离实例（isolate），每个新冷启动或跨越发布代际的实例仍需各自预热 `PublicReadCache`，并同时争抢 Supabase 上的 **5 个 Hyperdrive origin 连接**。
- 面向终端用户的网页访问还会先经过 `zhipanda-v2-web` 的 Cloudflare Edge Cache 削峰，而移动端或客户端直连 `api.zhipanda.com` 的 `/api/v2/*` 不会走 Web Worker 页面缓存。

## 4. 低成本缓存优化与 Supabase Free → Pro 扩容阈值

1. **低成本代码优化状态与后续项**：
   - **已完成（`#1000`）**：`PostgresJsonCatalogStore` 的 4 张只读 JSON 目录表已通过 `CachedCatalogReader` 接入隔离级 TTL 缓存（默认 60 秒）并随发布变更失效。
   - **已完成（`#1004`）**：`/api/v2/popular-pandas` 已接入隔离级 TTL 缓存（默认 60 秒）与 `inFlight` 单飞去重。
   - **已完成（`#974`）**：`PublicReadCache` 已加 LRU 容量上限（512 条）、键长上限（256 字符），仅缓存 `result.kind === "ok"`，并移除 `/api/v2/panda-covers` 缓存以防内存膨胀。
   - **后续可选优化**：若实时动态接入后 `/api/v2/venue-news` 或 `/api/v2/news` 成为热点，再为 `news.listPublishedOfficialVenueNews()` 与公开新闻列表补短 TTL 缓存。
2. **建议升级 Supabase Pro（与提升 Hyperdrive/连接池上限）的明确触发阈值**：
   - **并发排队阈值**：未缓存写库/用户态接口的稳态并发持续超过 **5**，导致生产接口 p95 排队延迟持续高于 **300ms**，或日志出现 `DB_CONNECTION_TIMEOUT_MS`（5000ms）连接超时 / Hyperdrive 池耗尽错误。
   - **Free 配额与运维红线**：接近 Supabase Free 方案额度（500 MB 数据库容量、5 GB 出站流量或 50,000 MAU），或进入公开商业推广期需要每日自动备份与时间点恢复（PITR）能力以保障用户与投稿数据安全。
