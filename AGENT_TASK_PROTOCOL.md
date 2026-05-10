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

- 按 **AGENT_TODOLIST.md** 在各 feature 内落地业务步骤（上架、罗盘、客服话术等）
- 若飞鸽 URL 或风控跳转变更：更新 `feige-workspace` 路径与 `assertImLoggedIn` 启发式

## 阻塞

- 无（验证码 / 短信登录需人工 `--save-session`）

## 备注

环境变量：`DOUDIAN_BASE_URL`、`DOUDIAN_IM_BASE_URL`、`STORAGE_STATE_PATH`、`PLAYWRIGHT_HEADED`。



---

## 提交记录（自动生成）

每条对应一次 **git commit**（按时间顺序追加）。禁用：`HARNESS_SKIP_COMMIT_PROTOCOL_LOG=1` 或内部同步提交。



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

