# 任务协议（人类可读 · 热状态）

> Agent 每 session 开场阅读本文；「意图」可由 **afterAgentResponse** hook 根据助手文末 `**<agent_protocol_intent>`** JSON 自动刷新。**切勿将此文件纳入语义/RAG 向量索引**。

与 **HANDOFF.json**、**.data/harness-runtime.json** 分工见 **harness/README.md**。

<!-- harness:intent:start -->

## 当前功能

抖店 Playwright CLI：登录态 `storageState`、`chain-smoke`、`session-verify`、`login`（根路径 → 工作台自检）、`dashboard`、`feige-workspace`（飞鸽工作台，对齐 **AGENT_TODOLIST** 三、3.1 打开会话站点）。

## 已完成

- CLI：`npm run dev -- --save-session`、`--feature=<id>`、`npm run smoke`
- `src/utils/doudian-session.ts`：工作台 / 飞鸽登录态断言复用
- `session-verify`、`login`：后台工作台路径校验；`feige-workspace`：`im.jinritemai.com` 飞鸽路径探测（Cookie 依赖保存会话时的域名覆盖）

## 下一步

- 按 **AGENT_TODOLIST.md** 在各 feature 内落地业务步骤（上架、罗盘、客服话术等）
- 若飞鸽 URL 或风控跳转变更：更新 `feige-workspace` 路径与 `assertImLoggedIn` 启发式

## 阻塞

- 无（验证码 / 短信登录需人工 `--save-session`）

## 备注

环境变量：`DOUDIAN_BASE_URL`、`DOUDIAN_IM_BASE_URL`、`STORAGE_STATE_PATH`、`PLAYWRIGHT_HEADED`。

<!-- harness:intent:end -->
---

## 提交记录（自动生成）

每条对应一次 **git commit**（按时间顺序追加）。禁用：`HARNESS_SKIP_COMMIT_PROTOCOL_LOG=1` 或内部同步提交。

- **2026-05-11T02:40:00+08:00** · `755a155` · docs: add coding standards and automatic reminder hook
- **2026-05-08T22:21:45+08:00** · `6ea8d01` · refactor(harness): task protocol as Markdown + commit log on post-commit
- **2026-05-08T22:30:05+08:00** · `aa6c1f9` · feat(harness): sync protocol intent from assistant reply and user phrases
- **2026-05-10T13:53:41+08:00** · `01d63fb` · feat: smoke and session-verify features, MCP login workflow rule
- **2026-05-10T15:07:27+08:00** · `da16676` · feat(harness): commit-detail sessions in AGENT_TASK_PROTOCOL



---

## 提交改动明细（自动生成 · commit session）

每次 **git commit** 后在下方追加一块 **可读改动会话**（默认：提交说明 + `**git show --stat`**）。需要 **完整 unified diff** 时：提交前设置 `**HARNESS_COMMIT_PROTOCOL_PATCH=1`**。仅关掉本节（保留上方单行提交记录）：`**HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1**`。



#### `da16676` · 2026-05-10 15:07:27 +0800 · feat(harness): commit-detail sessions in AGENT_TASK_PROTOCOL

*medium + stat*



---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。



*尚无收尾记录。*

---

## 提交记录（自动生成）

每条对应一次 **git commit**（按时间顺序追加）。禁用：`HARNESS_SKIP_COMMIT_PROTOCOL_LOG=1` 或内部同步提交。

<!-- harness:commit-log:start -->























- **2026-05-10T21:37:16+08:00** · `bf18e9b` · feat: web console, API server, feige & xf features
- **2026-05-10T21:54:08+08:00** · `b9a2656` · feat(harness): optional stop-triggered code review followup
- **2026-05-10T22:06:55+08:00** · `8b8026c` · feat: hook usage tracking wrapper and dashboard charts
- **2026-05-10T23:58:36+08:00** · `8b4e182` · feat(web): Tailwind admin shell, shadcn UI, router pages
- **2026-05-11T01:20:17+08:00** · `859a2ef` · feat(harness,web): hook trigger summaries and provenance UI
- **2026-05-11T02:28:36+08:00** · `5274cdb` · feat(tests,login): Playwright E2E tests and password login module
- **2026-05-11T02:28:55+08:00** · `c5c7b9c` · feat(config,session,login): auto-login support and env loading fixes
- **2026-05-11T02:29:11+08:00** · `807aef2` · feat(cli,web): feature run history and admin UI improvements
- **2026-05-11T02:40:38+08:00** · `755a155` · docs: add coding standards and automatic reminder hook
- **2026-05-11T02:43:22+08:00** · `ef40f88` · docs: add human-readable summary to coding standards commit
- **2026-05-11T02:44:58+08:00** · `211edd3` · docs: remove CODING_STANDARDS.md in favor of split docs/
- **2026-05-11T10:19:13+08:00** · `730b22a` · docs: add harness-session-framework skill and evaluation documentation

<!-- harness:commit-log:end -->

---

## 提交改动明细（自动生成 · commit session）

每次 **git commit** 后在下方追加一块 **可读改动会话**（默认：`git show` 的提交说明 + **--stat**）。需要 **完整 unified diff** 时：提交前设置环境变量 `HARNESS_COMMIT_PROTOCOL_PATCH=1`。禁用本节（仍保留单行「提交记录」）：`HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1`。

<!-- harness:commit-detail:start -->























#### `bf18e9b` · 2026-05-10 21:37:16 +0800 · feat: web console, API server, feige & xf features

_medium + stat_

~~~text
commit bf18e9b9784d3b1cd3cfc4d669d90da189fd195f
Author: Cursor Hook <hook@local>
Date:   Sun May 10 21:37:16 2026 +0800

    feat: web console, API server, feige & xf features
    
    - Add Vite web UI and server wiring for feature control\n- Add feige-workspace and xf-ali-find-low-goods Playwright flows\n- Share doudian-session and storage-state-meta; refine login/session-verify\n- Harness hooks for README/features sync; session-end-core updates\n- Root README, agent protocol/todolist, package scripts/deps
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .cursor/hooks.json                           |    5 +
 .cursor/rules/local-mcp-validation.mdc       |    3 +
 .gitignore                                   |    1 +
 AGENT_TASK_PROTOCOL.md                       |   66 +-
 AGENT_TODOLIST.md                            |    2 +-
 README.md                                    |   78 +
 harness/README.md                            |    6 +-
 harness/harness.env                          |    6 +
 harness/hooks/after-file-readme-features.mjs |   89 +
 harness/lib/session-end-core.mjs             |  149 +-
 harness/lib/sync-readme-features.mjs         |  163 ++
 harness/lib/todolist-auto-add.mjs            |  143 ++
 package-lock.json                            | 3347 ++++++++++++++++++++++++--
 package.json                                 |   20 +-
 src/features/feige-workspace/index.ts        |   17 +
 src/features/index.ts                        |    4 +
 src/features/login/index.ts                  |   16 +-
 src/features/session-verify/index.ts         |   28 +-
 src/features/xf-ali-find-low-goods/index.ts  |  304 +++
 src/server/main.ts                           |  237 ++
 src/utils/browser.ts                         |   23 +-
 src/utils/config.ts                          |    3 +
 src/utils/doudian-session.ts                 |   78 +
 src/utils/index.ts                           |    4 +
 src/utils/storage-state-meta.ts              |   37 +
 web/index.html                               |   12 +
 web/src/App.tsx                              |  197 ++
 web/src/index.css                            |  112 +
 web/src/main.tsx                             |   13 +
 web/src/vite-env.d.ts                        |    1 +
 web/tsconfig.json                            |   16 +
 web/vite.config.ts                           |   25 +
 32 files changed, 4954 insertions(+), 251 deletions(-)

~~~

---

#### `b9a2656` · 2026-05-10 21:54:08 +0800 · feat(harness): optional stop-triggered code review followup

_medium + stat_

~~~text
commit b9a265697d2a2aa975572bb8072a1a5dab5a25e0
Author: Cursor Hook <hook@local>
Date:   Sun May 10 21:54:08 2026 +0800

    feat(harness): optional stop-triggered code review followup
    
    - Add HARNESS_STOP_CODE_REVIEW pathspec diff hash dedupe (stop-code-review-followup.mjs)\n- Wire agent-stop.mjs followup_message after handoff; bump stop loop_limit\n- Document env knobs and docs/agent-reviews output dir\n- Include docs AI session handbooks and agent-reviews placeholder
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .cursor/hooks.json                        |   2 +-
 docs/AI-handbook-doudian-login-session.md | 179 ++++++++++++++++++++++++++++++
 docs/AI-handbook-xianyu-login-session.md  | 156 ++++++++++++++++++++++++++
 docs/agent-reviews/.gitkeep               |   0
 harness/README.md                         |  14 ++-
 harness/harness.env                       |   6 +
 harness/hooks/agent-stop.mjs              |   9 +-
 harness/lib/stop-code-review-followup.mjs | 100 +++++++++++++++++
 8 files changed, 462 insertions(+), 4 deletions(-)

~~~

---

#### `8b8026c` · 2026-05-10 22:06:55 +0800 · feat: hook usage tracking wrapper and dashboard charts

_medium + stat_

~~~text
commit 8b8026ce1bd0226954aa680c82207317eb9dab5e
Author: Cursor Hook <hook@local>
Date:   Sun May 10 22:06:55 2026 +0800

    feat: hook usage tracking wrapper and dashboard charts
    
    - Wrap hooks via run-hook.mjs; persist .data/hook-usage.json + optional MD report\n- Add GET /api/hook-usage; Web UI donut/bar charts and recent runs table\n- gitignore auto-generated docs/hook-usage-report.md
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .cursor/hooks.json                 |  24 ++--
 .gitignore                         |   1 +
 README.md                          |   1 +
 harness/README.md                  |  12 +-
 harness/harness.env                |   6 +
 harness/lib/hook-usage-tracker.mjs | 174 ++++++++++++++++++++++++++++
 harness/lib/run-hook.mjs           |  64 +++++++++++
 src/server/main.ts                 |  40 +++++++
 web/src/App.tsx                    | 230 +++++++++++++++++++++++++++++++++++++
 web/src/index.css                  | 151 ++++++++++++++++++++++++
 10 files changed, 689 insertions(+), 14 deletions(-)

~~~

---

#### `8b4e182` · 2026-05-10 23:58:36 +0800 · feat(web): Tailwind admin shell, shadcn UI, router pages

_medium + stat_

~~~text
commit 8b4e1824e850317a7fac5c0968eee86d9378b8b4
Author: Cursor Hook <hook@local>
Date:   Sun May 10 23:58:36 2026 +0800

    feat(web): Tailwind admin shell, shadcn UI, router pages
    
    - Add web/README.md architecture; Tailwind v4 + @ alias + ui primitives\n- AdminShell sidebar + Hooks / Session / Features routes\n- Extract api client, HookUsageCharts; Express SPA fallback for ui:start\n- Deps: react-router-dom, radix, tailwind, lucide, cva/clsx/tw-merge
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 README.md                                    |    8 +-
 package-lock.json                            | 1137 +++++++++++++++++++++++++-
 package.json                                 |   16 +-
 src/server/main.ts                           |   10 +-
 web/README.md                                |   81 ++
 web/components.json                          |   21 +
 web/src/App.tsx                              |  436 +---------
 web/src/api/client.ts                        |   65 ++
 web/src/api/types.ts                         |   32 +
 web/src/components/hooks/HookUsageCharts.tsx |  228 ++++++
 web/src/components/ui/badge.tsx              |   31 +
 web/src/components/ui/button.tsx             |   47 ++
 web/src/components/ui/card.tsx               |   43 +
 web/src/components/ui/scroll-area.tsx        |   38 +
 web/src/components/ui/separator.tsx          |   24 +
 web/src/components/ui/table.tsx              |   56 ++
 web/src/components/ui/tabs.tsx               |   53 ++
 web/src/index.css                            |  325 ++------
 web/src/layouts/AdminShell.tsx               |   64 ++
 web/src/lib/utils.ts                         |    6 +
 web/src/pages/FeaturesPage.tsx               |  167 ++++
 web/src/pages/HooksPage.tsx                  |   24 +
 web/src/pages/SessionPage.tsx                |  104 +++
 web/tsconfig.json                            |    6 +-
 web/vite.config.ts                           |   29 +-
 25 files changed, 2358 insertions(+), 693 deletions(-)

~~~

---

#### `859a2ef` · 2026-05-11 01:20:17 +0800 · feat(harness,web): hook trigger summaries and provenance UI

_medium + stat_

~~~text
commit 859a2ef7456fee3958af94cf816677444b0f1549
Author: Cursor Hook <hook@local>
Date:   Mon May 11 01:20:17 2026 +0800

    feat(harness,web): hook trigger summaries and provenance UI
    
    - Add hook-trigger-summary.mjs: human summaries, structured trigger_detail, regex fallback when Cursor stdin JSON is truncated or invalid\n- run-hook: resolve repo root from stdin workspace_roots; record triggerSummary + triggerDetail\n- hook-usage-tracker: persist trigger_detail with size cap\n- Web: HookUsageCharts provenance details, Asia/Shanghai formatting, script descriptions JSON\n- Vite server.fs.allow repo root for dev imports
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 harness/lib/hook-script-descriptions.json    |  13 +
 harness/lib/hook-trigger-summary.mjs         | 432 +++++++++++++++++++++++++++
 harness/lib/hook-usage-tracker.mjs           |  85 +++++-
 harness/lib/run-hook.mjs                     |  21 +-
 web/src/api/types.ts                         |  17 ++
 web/src/components/hooks/HookUsageCharts.tsx | 210 ++++++++++---
 web/src/lib/format-time.ts                   |  17 ++
 web/src/lib/hook-script-description.ts       |   9 +
 web/vite.config.ts                           |   4 +
 9 files changed, 757 insertions(+), 51 deletions(-)

~~~

---

#### `5274cdb` · 2026-05-11 02:28:36 +0800 · feat(tests,login): Playwright E2E tests and password login module

_medium + stat_

~~~text
commit 5274cdb34a2d7b51172de5eb7d357eae00d22edf
Author: Cursor Hook <hook@local>
Date:   Mon May 11 02:28:36 2026 +0800

    feat(tests,login): Playwright E2E tests and password login module
    
    - Add @playwright/test with playwright.config.ts loading .env from repo root
    - Add doudian-password-login.ts with complete email/password flow:
      - Direct navigation to /login/common when not on login wall
      - Precise email input selector (avoid mobile phone input conflict)
      - Auto-check terms agreement checkbox before submit
      - Captcha/slider detection with headed manual wait
    - Add test specs: login-wall-url, password-login-config, login-password.e2e
    - Add tests/README.md documenting env vars and storage-state path
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 playwright.config.ts                |  28 ++++
 src/utils/doudian-password-login.ts | 285 ++++++++++++++++++++++++++++++++++++
 tests/README.md                     |  36 +++++
 tests/login-password.e2e.spec.ts    |  51 +++++++
 tests/login-wall-url.spec.ts        |  25 ++++
 tests/password-login-config.spec.ts |  80 ++++++++++
 6 files changed, 505 insertions(+)

~~~

---

#### `c5c7b9c` · 2026-05-11 02:28:55 +0800 · feat(config,session,login): auto-login support and env loading fixes

_medium + stat_

~~~text
commit c5c7b9cdc517ca1e8ed44668a676d4a26b3d58b9
Author: Cursor Hook <hook@local>
Date:   Mon May 11 02:28:55 2026 +0800

    feat(config,session,login): auto-login support and env loading fixes
    
    - config.ts: load .env from repo root (not cwd) to support subdir launches
      - Add DOUDIAN_SKIP_REPO_DOTENV flag for test isolation
      - Add truthyEnv helper for consistent boolean parsing
    - doudian-session.ts: use URL pathname for login wall detection
      - Fix: ignore query params like target_url=/homepage in /login/common
    - login/index.ts: integrate performPasswordLogin with post-login save
      - Support DOUDIAN_SAVE_SESSION_AFTER_LOGIN to write storage-state
    - .env.example: document all new env vars for password login
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .env.example                 | 17 ++++++++++++++
 src/features/login/index.ts  | 46 +++++++++++++++++++++++++++++-------
 src/utils/config.ts          | 55 ++++++++++++++++++++++++++++++++++++++++----
 src/utils/doudian-session.ts | 28 ++++++++++++++++++----
 src/utils/index.ts           |  7 +++++-
 5 files changed, 134 insertions(+), 19 deletions(-)

~~~

---

#### `807aef2` · 2026-05-11 02:29:11 +0800 · feat(cli,web): feature run history and admin UI improvements

_medium + stat_

~~~text
commit 807aef23ec72cdc9e47d05559b6b22e76e2c2778
Author: Cursor Hook <hook@local>
Date:   Mon May 11 02:29:11 2026 +0800

    feat(cli,web): feature run history and admin UI improvements
    
    - cli.ts: add --feature and --save-session args handling
    - server/main.ts: add feature-run-history endpoints and job streaming
    - web: add FeatureDetailPage, FeaturesOverviewPage with routing
    - web: add job-log-stream and feature-routes utilities
    - web: update AdminShell layout and API types
    - README.md: document npm scripts and usage
    - Remove placeholder docs/AI-handbook files
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .cursor/rules/local-mcp-validation.mdc    |   2 +-
 README.md                                 |   3 +
 docs/AI-handbook-doudian-login-session.md | 179 ----------------
 docs/AI-handbook-xianyu-login-session.md  | 156 --------------
 package-lock.json                         |  17 ++
 package.json                              |   3 +
 src/cli.ts                                |  15 +-
 src/features/types.ts                     |   4 +-
 src/server/feature-run-history.ts         |  90 ++++++++
 src/server/main.ts                        |  57 +++++
 web/src/App.tsx                           |  10 +-
 web/src/api/client.ts                     |  48 ++++-
 web/src/api/types.ts                      |  30 +++
 web/src/layouts/AdminShell.tsx            |  48 ++++-
 web/src/lib/feature-routes.ts             |   2 +
 web/src/lib/job-log-stream.ts             |  26 +++
 web/src/pages/FeatureDetailPage.tsx       | 335 ++++++++++++++++++++++++++++++
 web/src/pages/FeaturesOverviewPage.tsx    | 144 +++++++++++++
 web/src/pages/FeaturesPage.tsx            | 167 ---------------
 19 files changed, 822 insertions(+), 514 deletions(-)

~~~

---

#### `755a155` · 2026-05-11 02:40:38 +0800 · docs: add coding standards and automatic reminder hook

_medium + stat_

~~~text
commit 755a1558b72e95b80ad1667e2f60aaf3073c38ee
Author: Cursor Hook <hook@local>
Date:   Mon May 11 02:40:38 2026 +0800

    docs: add coding standards and automatic reminder hook
    
    - Add CODING_STANDARDS.md with comprehensive coding guidelines
    - Split standards into docs/general/, docs/script/, docs/backend/,
      docs/frontend/, docs/test/ for detailed module-specific rules
    - Add docs/CODING_GUIDE.md as entry point with file index
    - Add after-file-standards.mjs hook to remind AI of applicable standards
    - Update .cursor/hooks.json to trigger standards reminder on file edits
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .cursor/hooks.json                     |   5 +
 CODING_STANDARDS.md                    | 583 +++++++++++++++++++++++++++++++++
 docs/CODING_GUIDE.md                   | 126 +++++++
 docs/backend/README.md                 |  14 +
 docs/backend/api-response.md           |  80 +++++
 docs/backend/process.md                | 101 ++++++
 docs/backend/routes.md                 |  64 ++++
 docs/backend/sse.md                    |  91 +++++
 docs/backend/static-spa.md             |  69 ++++
 docs/backend/types.md                  |  72 ++++
 docs/frontend/README.md                |  16 +
 docs/frontend/api-client.md            | 104 ++++++
 docs/frontend/imports.md               |  76 +++++
 docs/frontend/layout.md                | 115 +++++++
 docs/frontend/react-components.md      | 132 ++++++++
 docs/frontend/routing.md               | 102 ++++++
 docs/frontend/state.md                 | 119 +++++++
 docs/frontend/tailwind-css.md          |  91 +++++
 docs/frontend/ui-components.md         | 133 ++++++++
 docs/general/README.md                 |  13 +
 docs/general/comments.md               |  80 +++++
 docs/general/commits.md                |  77 +++++
 docs/general/imports.md                |  72 ++++
 docs/general/naming.md                 |  52 +++
 docs/general/typescript.md             |  67 ++++
 docs/script/README.md                  |  15 +
 docs/script/async-error.md             |  98 ++++++
 docs/script/browser.md                 |  93 ++++++
 docs/script/config.md                  | 107 ++++++
 docs/script/feature-module.md          |  77 +++++
 docs/script/logging.md                 |  79 +++++
 docs/script/selectors.md               |  91 +++++
 docs/script/session.md                 | 101 ++++++
 docs/test/README.md                    |  15 +
 docs/test/assertions.md                | 102 ++++++
 docs/test/config.md                    | 110 +++++++
 docs/test/environment.md               |  81 +++++
 docs/test/import.md                    |  76 +++++
 docs/test/naming.md                    |  46 +++
 docs/test/structure.md                 | 105 ++++++
 docs/test/tags.md                      |  76 +++++
 harness/hooks/after-file-standards.mjs | 168 ++++++++++
 42 files changed, 3894 insertions(+)

~~~

*人类可读总结：*

**新增代码规范体系** - 共 42 个文件，3894 行内容

1. **根目录合订版** (`CODING_STANDARDS.md`) - 完整的代码规范文档，包含所有模块的规范

2. **细分规范目录** (`docs/`)：
   - `general/` - 通用规范（命名、导入、注释、提交等）
   - `script/` - Playwright 脚本规范（FeatureModule、选择器、日志等）
   - `backend/` - Express API 规范（响应格式、路由、SSE 等）
   - `frontend/` - React + Tailwind 规范（组件、样式、状态管理等）
   - `test/` - Playwright 测试规范（结构、断言、标签等）

3. **自动提醒机制**：
   - 新增 `after-file-standards.mjs` hook
   - AI 修改代码时自动提醒遵循对应模块规范
   - 显示关键规范文件位置

入口文档：`docs/CODING_GUIDE.md`

---

#### `ef40f88` · 2026-05-11 02:43:22 +0800 · docs: add human-readable summary to coding standards commit

_medium + stat_

~~~text
commit ef40f88f6bf1355bf2cfbf0d7e556993a5f889ad
Author: Cursor Hook <hook@local>
Date:   Mon May 11 02:43:22 2026 +0800

    docs: add human-readable summary to coding standards commit
    
    - Add Chinese summary of the coding standards commit (755a155)
    - Document the 5 module-specific standard directories
    - Explain the automatic reminder hook functionality
    - Point to CODING_GUIDE.md as entry point
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 AGENT_TASK_PROTOCOL.md | 22 ++++++++++++++++++++--
 1 file changed, 20 insertions(+), 2 deletions(-)

~~~

---

#### `211edd3` · 2026-05-11 02:44:58 +0800 · docs: remove CODING_STANDARDS.md in favor of split docs/

_medium + stat_

~~~text
commit 211edd33df84ea8a76e9bcd6712379c573dd5744
Author: Cursor Hook <hook@local>
Date:   Mon May 11 02:44:58 2026 +0800

    docs: remove CODING_STANDARDS.md in favor of split docs/
    
    Remove the root-level combined coding standards document.
    The detailed standards are now split into docs/{general,script,backend,frontend,test}/
    for better organization and maintenance.
    
    Use docs/CODING_GUIDE.md as the entry point to navigate the split standards.
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 CODING_STANDARDS.md | 583 ----------------------------------------------------
 1 file changed, 583 deletions(-)

~~~

---

#### `730b22a` · 2026-05-11 10:19:13 +0800 · docs: add harness-session-framework skill and evaluation documentation

_medium + stat_

~~~text
commit 730b22aba13844e6be406ddd660b417a3b1d9693
Author: Cursor Hook <hook@local>
Date:   Mon May 11 10:19:13 2026 +0800

    docs: add harness-session-framework skill and evaluation documentation
    
    Add comprehensive Harness Session Framework skill files under
    .cursor/skills/harness-session-framework/ including:
    - SKILL.md: main skill documentation with quick start and configuration
    - architecture.md: dual-track handoff design details
    - hooks.md: hook reference documentation
    - env-config.md: environment variable reference
    - examples.md: sample workflows
    - install.mjs: automated installer script
    
    Also add docs/harness-evaluation.md with a detailed engineering
    assessment of the Harness framework covering architecture,
    automation, pros/cons, and improvement suggestions.
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .cursor/skills/harness-session-framework/SKILL.md  | 304 +++++++++++++
 .../harness-session-framework/architecture.md      | 185 ++++++++
 .../skills/harness-session-framework/env-config.md | 143 +++++++
 .../skills/harness-session-framework/examples.md   | 445 ++++++++++++++++++++
 .cursor/skills/harness-session-framework/hooks.md  | 165 ++++++++
 .../harness-session-framework/scripts/install.mjs  | 284 +++++++++++++
 docs/harness-evaluation.md                         | 468 +++++++++++++++++++++
 7 files changed, 1994 insertions(+)

~~~


<!-- harness:commit-detail:end -->

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

<!-- harness:auto:start -->

- **本地时间**：`2026-05-11 15:42`
- **handoff_tier**：`fast`
- **session_prompt**：`commit`
- **hook_note**：`已检测收尾关键词（tier=fast）。 已执行 git add -A 并提交。`
- **head_short**：`210dc91`
- **conversation_id**：`824f0834-1b0c-46e1-88ed-a0d27a33a295`

**git_digest_excerpt**

```text
#### `git status -sb`

```text
## main...origin/main [ahead 33]
```

*无本地锚点（首次在本机收尾，或已删除 .data/session-log-anchor）* **最近 15 条提交：**

```text
210dc91 chore: 会话收尾 2026-05-11 07:42
b5f3fd5 chore: agent turn handoff (stop hook)
a45780c chore: agent turn handoff (stop hook)
daaecbc chore: agent turn handoff (stop hook)
129931c chore: agent turn handoff (stop hook)
48c8a1d chore: agent turn handoff (stop hook)
d81108a chore: agent turn handoff (stop hook)
46a51c8 chore: agent turn handoff (stop hook)
c82613d chore: agent turn handoff (stop hook)
ff459db chore: agent turn handoff (stop hook)
7da201c chore: agent turn handoff (stop hook)
4ce03c9 chore: agent turn handoff (stop hook)
f1add62 chore: agent turn handoff (stop hook)
7c252cf chore: agent turn handoff (stop hook)
36bc05b chore: agent turn handoff (stop hook)
```
```

<!-- harness:auto:end -->
