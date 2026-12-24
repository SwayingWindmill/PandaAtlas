# 吱熊猫设计系统

- **状态：** 当前生效。网站公开页面以第 1–9 节为准。App 以根目录 `DESIGN.md` 为准（第 10 节只留链接）。
- **生效日期：** 2026-12-24（网站换新标志、黑白粉配色和标题字体；App 暂不变）
- **适用范围：** `apps/web` 的公开页面和共享组件，以及 `apps/mobile`（App，写法见根目录 `DESIGN.md`）。
- **取值来源：** 网站的数值在 `apps/web/styles/tokens.css`。App 的数值在 `apps/mobile/src/design/tokens.ts`，由它生成 `apps/mobile/src/global.css` 和 `DESIGN.md` 的 front matter。两份不再共用色阶和字号。本文和对应 token 文件不一致时以 token 文件为准，并修正本文。
- **样板页面：** 网站是首页 `features/home/`、熊猫列表 `app/[locale]/pandas/`、熊猫资料页 `features/profile/`；App 是家谱 `apps/mobile/src/app/pandas/[slug]/family.tsx`。新页面先照着样板的写法做。

## 1. 十条规则

每个公开页面的改动都要满足这十条。评审时逐条对照。

1. **不用「·」当分隔符。** 并列的次要信息用间距隔开（见 4.3 的 meta 行），不用标点串起来。
2. **不加解释性文字。** 不写「这里展示的是……」「我们只……」这类说明段落。界面本身说不清楚的，先改结构和标签，而不是加一段话。
3. **文案面向熊猫爱好者。** 好懂、不口语化、不造词，长度和场景匹配：按钮两到四个字，标题一句话。用第 7 节的词表。
4. **只有黑、白、雾灰和一种粉。** 颜色只读 `--pa-*`（见第 2 节）。
5. **对齐和圆角。** 做光学对齐（例如热门链接和搜索框里的文字对齐，而不是和框线对齐）；有嵌套时圆角同心：内圆角 = 外圆角 − 两者间距。
6. **线条一律 0.5px。** 用 `var(--pa-border)`。
7. **动效从简。** 默认不加；需要时用 `var(--pa-duration)`（250ms）和 ease-out。不做图片悬停放大、按下缩放这类装饰动效。
8. **字号最多四档，最小 12px。** 层级不够时用字重、颜色和间距来拉开，而不是再加一档字号（见第 3 节）。首页是例外：它用标题字体的大字说话。
9. **少让用户做判断。** 必须选择时，放在用户本来就打算选的地方（例如筛选栏）。先排信息优先级，次要信息收起或删掉。
10. **克制使用圆角和阴影。** 阴影只给真正浮起来的层（浮层卡片、下拉菜单）。不用卡片左侧彩色竖线。

## 2. 颜色

### 2.1 四种颜色

熊猫是黑白的，刚出生时是粉的。网站只用这几种颜色，热闹交给照片。

| 颜色 | token | 用在哪里 |
|---|---|---|
| 白 `#ffffff` | `--pa-color-canvas`、`--pa-color-surface` | 页面和卡片背景 |
| 黑 `#000000` | `--pa-color-ink`、`--pa-color-accent` | 文字、主按钮、页脚 |
| 雾灰 `#eceeef` | `--pa-color-surface-subtle` | 次按钮、空状态、照片占位；悬停和按下各深一级 |
| 新生粉 `#ff9c94` | `--pa-color-highlight` | 唯一的点缀色，见 2.2 |

提醒和错误仍用 `@radix-ui/colors` 的 `amber` 和 `red`，照片遮罩用 `black-alpha` / `white-alpha`，在 `app/globals.css` 顶部引入。不再引入其他色板。

### 2.2 粉色只用在这些地方

- 标志；
- 和「我的熊猫」有关的操作：选它、设为我的熊猫、页头头像的圈、收藏爱心；
- 首页的认脸按钮和生日区块；
- 新动态标记、时间线里「现在」的节点、键盘焦点框。

粉底上的字用黑色。白底上的粉色文字用 `--pa-color-highlight-text`（更深，对比度够）。新增使用位置前先问：去掉它，用户会不会错过什么？不会就不加。

### 2.3 首页每只熊猫有自己的底色

首页首屏的深色底取自那张照片，写在 `apps/web/features/home/home-picks.ts`，白字放在上面要达到 WCAG AA。其他页面不用。

### 2.4 在代码里怎么写

- 页面和组件只读 `--pa-*` 语义 token，不直接写色阶变量，也不写十六进制或 `rgba()`。照片遮罩可以直接用 `--black-a*`。
- Tailwind 写法：`bg-[var(--pa-color-surface-subtle)]`。不要用 Tailwind 自带色板（`bg-stone-100`、`text-amber-900` 等）。
- 文字对比度由 axe 测试把关（WCAG AA）。amber-11 放在 amber-3 上只有 4.24，不够，提醒块里的正文用 amber-12。

## 3. 文字

### 3.1 四档字号

| token | 大小 | 用途 |
|---|---|---|
| `--pa-text-meta` | 12px | 次要信息：日期、地点、数量、筛选标签、页脚小标题、版本号 |
| `--pa-text-body` | 16px | 正文、按钮、链接、卡片上的熊猫名字 |
| `--pa-text-title` | 20px | 区块标题（h2）、资料页时间线和家人的小节标题 |
| `--pa-text-display` | 32–48px 随屏宽变化 | 每页唯一的 h1 |

Tailwind 对应：`text-xs`（12）、`text-base`（16）、`text-xl`（20）。不用 `text-sm`（14）、`text-lg`（18）、`text-2xl` 及以上。

全局的 h1、h2 默认字号写在 `styles/typography.css`，选择器用 `:where()` 降到零权重，所以模块里的类名可以直接覆盖。

### 3.2 层级靠字重、颜色和间距

- 字重：正文 400；名字、事实值 700；区块标题 800；h1 900。
- 颜色：主信息 `--pa-color-ink`，次要信息 `--pa-color-ink-muted`。
- 例子：资料页事实列表是「12px 灰色标签 + 16px 粗体值」，不是两档字号的标题。

### 3.3 字体

- 标题和熊猫名字用 Chiron GoRound TC 的最粗字重（SIL OFL，许可证在 `apps/web/public/fonts/OFL.txt`）。它笔画圆、分量重，和标志是一家人。
- 正文用系统中文字体（苹方、微软雅黑、思源黑体），不加载网络字体。
- 标题字体是裁过的，只留网站用到的字，约 230 KB，由 `apps/web/scripts/build-display-font.py` 生成。没裁进去的字会落到系统字体，所以新增大标题文案或发布新名字后要重新生成。
- 中文标点故意不裁进去：这款字体把「。」「，」放在格子中间，不是简体中文的写法。

### 3.4 标志

歪头的熊猫脸，外面一圈粉。源文件是 `apps/web/public/brand/zhipanda-mark.svg`，自带黑、白、粉三色，深浅底都用同一张，不反色、不改成单色。图标和分享图由 `apps/web/scripts/build-brand-icons.mjs` 从它生成。

## 4. 间距、圆角、线条、阴影

### 4.1 内容宽度与页边距

- 内容最大宽度 `--pa-content-max`（77.5rem），页边距 `--pa-space-page`（16–64px 随屏宽变化）。共享写法是 `.pa-shell`（`className="pa-shell"`）。
- 区块之间 56px（3.5rem）；标题与内容之间 20–24px。

### 4.2 圆角

| token | 大小 | 用途 |
|---|---|---|
| `--pa-radius-sm` | 8px | 嵌在 16px 圆角里、间距 8px 的元素 |
| `--pa-radius-md` | 12px | 小卡片、地点结果 |
| `--pa-radius-lg` | 16px | 照片卡片、空状态、提醒块、下拉菜单 |
| `--pa-radius-xl` | 24px | 首屏大图、收藏区块 |
| `--pa-radius-pill` | 胶囊 | 按钮、搜索框、筛选下拉 |

同心示例：搜索框高 56px、内边距 6px，里面的按钮也是胶囊，两者圆心重合；下拉菜单 16px 圆角、内边距 6px，菜单项圆角 10px。

### 4.3 线条

- 一律 `var(--pa-border)`（0.5px）。Tailwind 写 `border-[0.5px]`、`ring-[0.5px]`。
- 列表优先用分隔线，不用一格一格的底色卡片（资料页事实列表、生活过的地方）。

### 4.4 阴影

只有 `--pa-shadow-float`，只给导航下拉菜单这类浮层。其他卡片 `--pa-shadow-card` 为 `none`。

### 4.5 动效

- 只在状态切换需要提示时加，例如下拉箭头旋转、按钮颜色变化：`transition-colors duration-250 ease-out`。
- `prefers-reduced-motion` 下全部关闭（`styles/motion.css`）。

## 5. 常用组件写法

| 组件 | 写法 |
|---|---|
| 主按钮 | 胶囊，高 44–48px，黑底白字，16px 粗体 |
| 次按钮 | 胶囊，雾灰底黑字；悬停深一级 |
| 文字链接 | 黑色粗体，无下划线，悬停出现下划线（偏移 3px） |
| 搜索框 | 胶囊，0.5px `--pa-color-line-strong` 线，左侧图标，右侧主按钮；聚焦时线变黑 |
| 筛选 | 原生 `<select>` 包成胶囊，标签 12px 灰色在前、当前值粗体在后；一个「应用筛选」按钮，无 JavaScript 也能用 |
| 照片卡片 | 4:5 照片、16px 圆角；下面是名字（16px 粗体）和 meta 行；整张卡是一个链接，悬停只给名字加下划线 |
| meta 行 | 12px `--pa-color-ink-muted`，项与项之间 12px 间距，可换行 |
| 事实列表 | 两列 `<dl>`，每项上方一条 0.5px 线，12px 标签 + 16px 粗体值 |
| 待确认标签 | 只有「待确认」「有争议」「已更正」「已宣布」「已取消」才显示，12px amber-11，跟在值后面；已确认的不标 |
| 空状态 | 雾灰底、16px 圆角、一句短话；能给下一步就给一个链接或按钮 |
| 提醒块 | amber-3 底、amber-12 字、16px 圆角；只在资料过期、部分缺失或无法更新时出现 |
| 数据版本 | 资料正常时只在页尾留一行 12px 小字「资料版本 …」 |

组件来源仍按 `ui-component-sourcing-policy.md`：先找成熟组件（shadcn/Radix 等），再按本文调样式。

## 6. 页面结构

- **首页：** 从「我的熊猫」开始。没选过时，首屏问「哪只是你的熊猫？」，八张脸可选；选过后，首屏变成「今天的它」：活了多少天、离生日几天、当地几点、大概在做什么。往下依次是此刻各地的熊猫、认脸、生日、找熊猫。
  - 「大概在做什么」按野外大熊猫的作息推算，文案必须带「大概」，并注明来源。
  - 时间和天数只在浏览器里算，因为页面会被边缘缓存。
  - 选择只存在本机（`apps/web/lib/my-panda/my-panda-store.ts`），不需要登录。
- **列表页：** 标题和数量、搜索框、吸顶筛选栏、照片网格、分页。没有结果时给建议的熊猫和清除筛选。
- **资料页：** 先放照片和身份（名字、别名、简介、事实列表、收藏和见过），再放动态、经历和家人（两栏）、生活过的地方、照片，最后是数据版本。参照百科信息框的顺序：性别、出生、所在地、父母放在首屏。
- 每页只有一个 h1，区块用 h2，区块内小节用 h3。

## 7. 文案词表

| 概念 | 中文 | English |
|---|---|---|
| 熊猫资料页 | 熊猫资料 | Panda profile |
| 生活状态 | 在世 / 已离世 | Living / Deceased |
| 当前地点 | 所在地 | Lives at |
| 父母 | 父母 | Parents |
| 经历 | 经历 | Life story |
| 生活过的地方 | 生活过的地方 | Places lived |
| 动态 | 熊猫动态 | Panda updates |
| 未定的记录 | 待确认 / 有争议 | Unconfirmed / Disputed |
| 无数据 | 暂无记录 / 暂无照片 | Unknown / No photos yet |
| 收藏 | 收藏 / 已收藏 | Favorite / Favorited |

不用「档案」「投影」「交付」「结构化」「精度」「结论状态」这类内部词。出生年份写「2008 年出生」，不写「2008 年生」或单独一个年份。

## 8. 参考过的资料

- Radix Colors《Understanding the scale》和《Composing a palette》：十二级色阶用途、提醒和错误色的选择。<https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale>
- Wikipedia「Mei Xiang」信息框：熊猫个体资料的常见顺序（照片、物种、性别、出生、所在地、父母、后代）。<https://en.wikipedia.org/wiki/Mei_Xiang>
- Apple Human Interface Guidelines《Typography》：用字重和颜色表达层级、设置最小可读字号。<https://developer.apple.com/design/human-interface-guidelines/typography>

参考网站只提炼成上面的规则，不照搬某一家的整体样式。

## 9. 交付前自查（网站）

App 的自查看根目录 `DESIGN.md`，不按下面的四档字号和 Radix 色阶。

1. 对照第 1 节十条规则逐条检查；
2. 页面里没有新增十六进制颜色、`rgba()`、Tailwind 自带色板、14px 或 18px 字号，边框都是 0.5px（键盘焦点框除外）；
3. 中文和英文、桌面（1440）和手机（390）都截图看过，包括空状态、无照片、加载失败；
4. `npm run lint`（含设计和文案检查）、`npm run typecheck`、Playwright 冒烟和无障碍测试通过；
5. 320px 宽度和 200% 文字放大下没有横向溢出。

## 10. App（`apps/mobile`）

App 的设计系统已经合并到仓库根目录的 [`DESIGN.md`](../../DESIGN.md)，那里是唯一的来源：颜色、文字样式、间距、圆角、组件清单、页面模板、状态、动效与触感、文案和数字格式、弃用清单都在那里。数值来自 `apps/mobile/src/design/tokens.ts`，改完运行 `npm run design:tokens -w @zhipanda/mobile`。开发版可以打开 `/dev/design-system` 看全部 token。
