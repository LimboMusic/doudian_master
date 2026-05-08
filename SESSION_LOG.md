# Session 记录

本文件在 **每次 Cursor 收尾提示词**触发（与 `harness/hooks/prompt-session-end.mjs` 中 `SESSION_END_PHRASES` 一致）时追加一节，便于 **后续聊天 / 其他 AI Session** 快速了解「上一段对话结束时仓库里发生了什么」。**完整说明见 [`harness/README.md`](./harness/README.md)。**

- **与 `UPDATE_LOG.md` 的区别**：`UPDATE_LOG` 侧重 **每次 git commit** 的条目；`SESSION_LOG` 侧重 **一次对话 Session 结束** 时的合并摘要（含自上一 Session 起的提交列表、`diff --stat`、当前工作区状态等）。
- **锚点文件**：`.data/session-log-anchor`（默认被 `.gitignore` 忽略）存上一 Session 结束时的 `HEAD`，用于计算「本 Session 期间」的提交范围；换机器或删掉该文件后，首次只会列出最近提交与工作区，无范围对比。
- **Windows / macOS**：与 `UPDATE_LOG` 相同，依赖 **Git + Node**；Cursor Hook 使用 `node harness/hooks/...`（由 `.cursor/hooks.json` 配置）。
- **机读交接**：同一次收尾会写入根目录 **`HANDOFF.json`**（结构化字段：HEAD、锚点、TODOLIST、改动路径列表等）。新开 **Agent** 会话时，**`sessionStart`** Hook 会把该文件内容注入上下文，便于接续任务。

---
