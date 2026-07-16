---
updated_at: "2026-07-17 00:21 +08:00"
---

# Harness

> 会话级框架：生命周期 hook、HANDOFF 状态机、stop gate。
> 同时挂在 Cursor（`.cursor/hooks.json`）与 Claude Code（`.claude/settings.json`）。
> Last updated: 2026-07-17 00:13 +08:00

## 双轨交接

| 轨道 | 文件 | 谁维护 | 用途 |
|------|------|--------|------|
| 意图 | `AGENT_TASK_PROTOCOL.md` | 人/agent | 记当前任务的意图与约束 |
| 现场 | `.data/harness-runtime.json` | hook | 运行时热状态（gitignore） |
| 机读摘要 | `HANDOFF.json` | hook | sessionStart 注入的机读交接 |

> 协议 + runtime **勿入 RAG/向量索引**；历史叙事收敛到 `HANDOFF.git_digest_markdown` 与 git 记录。

## 生命周期

- **sessionStart**：注入 HANDOFF 摘要 + harness 说明。
- **afterFileEdit**（Cursor）：保存源码后刷新 `src/features/<id>/README.md` 与 MCP 文档的 AUTO 区块。
- **stop**：收尾关键词（如「先 commit」「会话收尾」）触发 git add/commit + 同步 HANDOFF。

## 相关笔记

- [[OpenSpec]] — 变更工作流（热状态来自 `openspec/changes/<active>/`）
- [[Repo Layout]] — 目录地图
