# 任务协议（人类可读 · 热状态）

> Agent 每 session 开场阅读本文；「意图」可由 **afterAgentResponse** hook 根据助手文末 **`<agent_protocol_intent>`** JSON 自动刷新。**切勿将此文件纳入语义/RAG 向量索引**。

与 **HANDOFF.json**、**.data/harness-runtime.json** 分工见 **harness/README.md**。

<!-- harness:intent:start -->

## 当前功能

—

## 已完成

-

## 下一步

-

## 阻塞

-

## 备注

-

<!-- harness:intent:end -->

---

## 提交记录（自动生成）

每条对应一次 **git commit**（按时间顺序追加）。禁用：`HARNESS_SKIP_COMMIT_PROTOCOL_LOG=1` 或内部同步提交。

<!-- harness:commit-log:start -->





- **2026-05-08T22:21:45+08:00** · `6ea8d01` · refactor(harness): task protocol as Markdown + commit log on post-commit
- **2026-05-08T22:30:05+08:00** · `aa6c1f9` · feat(harness): sync protocol intent from assistant reply and user phrases
- **2026-05-10T13:53:41+08:00** · `01d63fb` · feat: smoke and session-verify features, MCP login workflow rule

<!-- harness:commit-log:end -->

---

## 提交改动明细（自动生成 · commit session）

每次 **git commit** 后在下方追加一块 **可读改动会话**（默认：提交说明 + **`git show --stat`**）。需要 **完整 unified diff** 时：提交前设置 **`HARNESS_COMMIT_PROTOCOL_PATCH=1`**。仅关掉本节（保留上方单行提交记录）：**`HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1`**。

<!-- harness:commit-detail:start -->

<!-- harness:commit-detail:end -->

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

<!-- harness:auto:start -->

_尚无收尾记录。_

<!-- harness:auto:end -->
