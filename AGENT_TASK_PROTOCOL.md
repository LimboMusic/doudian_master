# 任务协议（人类可读 · 热状态）

> Agent 每 session 开场阅读本文；「意图」可由 **afterAgentResponse** hook 根据助手文末 `**<agent_protocol_intent>`** JSON 自动刷新。**切勿将此文件纳入语义/RAG 向量索引**。

与 **HANDOFF.json**、**.data/harness-runtime.json** 分工见 **harness/README.md**。



## 当前功能

抖店 Playwright CLI：登录态 `storageState`、`chain-smoke`、`session-verify`、`login`（根路径 → 工作台自检）、`dashboard`、`feige-workspace`（飞鸽工作台，对齐 **AGENT_TODOLIST** 三、3.1 打开会话站点）。

## 已完成

- CLI：`npm run dev -- --save-session`、`--feature=<id>`、`npm run smoke`
- `src/utils/doudian-session.ts`：工作台 / 飞鸽登录态断言复用
- `session-verify`、`login`：后台工作台路径校验；`feige-workspace`：`im.jinritemai.com` 飞鸽路径探测（Cookie 依赖保存会话时的域名覆盖）

## 下一步

- **晓风上货页面登录**：实现晓风 / 低价好物相关域（如 `xfdyorder.zzbtool.com` 等）的登录态检测、失败分支与可复用的 session 策略（与抖店 `storageState`、`--save-session` 流程衔接；落点优先 `src/features/xf-ali-find-low-goods` 或抽至 `src/utils` 供多 feature 复用）

## 备注

环境变量：`DOUDIAN_BASE_URL`、`DOUDIAN_IM_BASE_URL`、`STORAGE_STATE_PATH`、`PLAYWRIGHT_HEADED`。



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

每次 **git commit** 后在下方追加一块 **可读改动会话**（默认：提交说明 + `**git show --stat`**）。需要 完整 unified diff 时：提交前设置 `**HARNESS_COMMIT_PROTOCOL_PATCH=1`**。仅关掉本节（保留上方单行提交记录）：`**HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1**`。

#### `da16676` · 2026-05-10 15:07:27 +0800 · feat(harness): commit-detail sessions in AGENT_TASK_PROTOCOL

*medium + stat*

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

*尚无收尾记录。*

---

## 提交记录（自动生成）

每条对应一次 **git commit**（按时间顺序追加）。禁用：`HARNESS_SKIP_COMMIT_PROTOCOL_LOG=1` 或内部同步提交。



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



---

## 提交改动明细（自动生成 · commit session）

每次 **git commit** 后在下方追加一块 **可读改动会话**（默认：`git show` 的提交说明 + **--stat**）。需要 **完整 unified diff** 时：提交前设置环境变量 `HARNESS_COMMIT_PROTOCOL_PATCH=1`。禁用本节（仍保留单行「提交记录」）：`HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1`。



#### `bf18e9b` · 2026-05-10 21:37:16 +0800 · feat: web console, API server, feige & xf features

*medium + stat*

---

#### `b9a2656` · 2026-05-10 21:54:08 +0800 · feat(harness): optional stop-triggered code review followup

*medium + stat*

---

#### `8b8026c` · 2026-05-10 22:06:55 +0800 · feat: hook usage tracking wrapper and dashboard charts

*medium + stat*

---

#### `8b4e182` · 2026-05-10 23:58:36 +0800 · feat(web): Tailwind admin shell, shadcn UI, router pages

*medium + stat*

---

#### `859a2ef` · 2026-05-11 01:20:17 +0800 · feat(harness,web): hook trigger summaries and provenance UI

*medium + stat*

---

#### `5274cdb` · 2026-05-11 02:28:36 +0800 · feat(tests,login): Playwright E2E tests and password login module

*medium + stat*

---

#### `c5c7b9c` · 2026-05-11 02:28:55 +0800 · feat(config,session,login): auto-login support and env loading fixes

*medium + stat*

---

#### `807aef2` · 2026-05-11 02:29:11 +0800 · feat(cli,web): feature run history and admin UI improvements

*medium + stat*

---

#### `755a155` · 2026-05-11 02:40:38 +0800 · docs: add coding standards and automatic reminder hook

*medium + stat*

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

*medium + stat*

---

#### `211edd3` · 2026-05-11 02:44:58 +0800 · docs: remove CODING_STANDARDS.md in favor of split docs/

*medium + stat*

---

#### `730b22a` · 2026-05-11 10:19:13 +0800 · docs: add harness-session-framework skill and evaluation documentation

*medium + stat*



---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。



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
```

