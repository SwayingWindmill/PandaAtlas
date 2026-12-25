# AGENTS.md

非简单任务从 `.agents/skills/poteto-mode/SKILL.md` 开始。本文件只写代码、类型和自动检查看不出来的事；与技能冲突时以本文件为准。

## 做事

- 开工先说清用户的目标和最小改动，然后直接做，不等确认；下面列出的需要用户同意的事除外。
- 不扩大需求。发现无关问题就说明，不顺手改。
- 不熟悉或复杂的功能先看项目现有实现，再找开源方案（看 Star、更新情况和许可证），说明复用还是自研的理由。引入新依赖也要说明理由。
- 修 Bug 先复现、找到根因，再加能复现它的回归测试。不用补丁或重试掩盖。
- 注释只写代码看不出的原因或外部约束。
- 没跑过的测试不能说通过；验证不了就写明没验证什么、为什么。
- 不在代码、日志或回答里暴露密钥、令牌、密码、个人信息和其他敏感信息。
- 生成的文件不手改：找到源定义，跑生成命令。
- 代码里剩下的 `PandaAtlas` 标识（包名、数据库、User-Agent、仓库地址）是兼容约定，不要顺手改名。用户看得到的旧名字要改成吱熊猫。
- 完成后说明：改了什么、为什么、跑了哪些验证、还有什么风险。
- 提交信息和 PR 用中文，说短句、不说套话。提交信息加 Conventional Commits 前缀（`fix(mobile): …`），PR 按 `.github/PULL_REQUEST_TEMPLATE.md` 写，`## Why` 开头写用户的目标。

## 每次都要用户在对话里明确同意

先说明影响，再等同意。下面没列到的高影响操作也一样。

- 合并本次对话以外开的 PR
- 删除本次任务以外的 worktree 或分支（先列出状态：已合并、未合并、有未提交改动）
- 任何直接改动生产环境的操作：数据库、Cloudflare、Supabase 的数据、配置和密钥
- 生产部署（`Production` 环境审批）、批量内容发布（`production-batch`）、执行迁移
- 强推共享分支、删除数据、覆盖用户文件
- 改 GitHub 仓库设置、分支保护、环境或密钥

## Worktree

- `E:\Code\PandaAtlas` 是多个会话共用的检出：不在里面提交或切分支，不覆盖别人未提交的改动。
- 每个任务：`git fetch --prune origin`，再 `git worktree add ../PandaAtlas-<task> -b <branch> origin/main`，在里面跑 `npm ci`（约 5 分钟）。不建在仓库目录里，不检出本地 `main`。
- `node_modules` 不要用 junction 或软链接连到共用检出：workspace 链接会指回共用检出的包，Expo Router 会找错 app 目录。
- 不用 `git stash`：所有 worktree 共用一个 stash 列表。
- 不提交本地调试时对 `apps/mobile/package.json` 的临时改动。
- 临时记录放 `.audit/`，它不进 git。

## 合并

1. PR 的目标分支必须是 `main`（`gh pr view <n> --json baseRefName`）；不是就停下来问用户。
2. CI 跑绿，并且至少一个独立 reviewer（不是写代码的 agent）给出 PASS。自己的审查和测试不算。
3. `gh pr merge <n> --squash --match-head-commit <审查过的 head>`。不传 `--delete-branch`。不开自动合并：审查之后再推的提交会没审就合进去。
4. 收尾做完才算完成：切出目录、停掉里面的进程，`git -C <worktree> status --short` 确认没有要留的改动，`git worktree remove <path>`（确认只剩 `.audit/` 或构建产物时才加 `--force`），`git branch -D <branch>`，`git worktree prune`，`git fetch --prune origin`；再看 `main` 上那次 Development Verification。放弃没合并的分支前，先确认没有未推送的改动。Windows 留下 `node_modules` 空壳时，先删残留目录再 prune。

## 验证

- 看真实运行结果，不只看编译和测试通过。
- 提交之后跑 `npm run verify:dev` 要加 `-- --base origin/main`，否则它只看未提交的改动。
- `apps/mobile` 里用户看得见的改动用 `apps/mobile/.claude/skills/verify/` 驱动检查；功能变了就更新它的 `features/`。
- Windows 上 Hyper-V 会占掉本地 Supabase 的 543xx 端口。`npm run infra:start` 会打印修复命令，那是系统设置，由用户执行。本机跑不了时用 GitHub Actions 的 `Mobile E2E`。

## 界面与内容

- 改界面布局前先出效果图，用户批准后再写代码。
- 图标直接放，不放进有底色的方块或圆里。
- 示例、占位数据不能上线；不编造熊猫资料。
- 网站设计规则见 `docs/design/zhipanda-design-system.md`。

## Issue

- 任务在 GitHub Issues（`SwayingWindmill/PandaAtlas`）。项目状态和下一步看 `docs/agents/issue-tracker.md`，标签看 `docs/agents/triage-labels.md`。
- 做完一个 Issue 就报告结果和验证；用户要求继续，或已经定好顺序，才做下一个。用户要求时才跑 `/retro`。
- 术语和 ADR 见 `docs/agents/domain.md`。
