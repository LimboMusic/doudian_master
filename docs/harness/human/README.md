# Harness / Cursor Hooks（人类可读）

## 在仓库里扮演什么角色

`harness/` 与 `.cursor/hooks.json` 把 **Cursor 编辑器事件**（如保存文件、会话结束）接到本仓库的 **Node 脚本**：自动同步文档、写 HANDOFF、可选跑验证命令、统计 hook 用量等。目标是让「人类意图」和「机器可续跑现场」留在约定文件里，而不是散落在聊天记录中。

## 项目特点

- **双轨交接**：意图热状态在 `AGENT_TASK_PROTOCOL.md`；结构化快照在 `HANDOFF.json`；运行轨迹在 `.data/harness-runtime.json`（gitignore）。
- **文档与 hook 同源**：各 hook 的说明页在 [../hooks/README.md](../hooks/README.md)（由 `npm run sync:hook-docs` 从源码与注册表生成），改脚本后保存会触发刷新。
- **安全钩子**：`before-shell-safety` / `pre-tool-safety` 等对危险命令做审计，降低 Agent 误操作风险。

## 给开发者的阅读顺序

1. 仓库根 [harness/README.md](../../../harness/README.md)（实现细节与环境变量）
2. 本目录下自动生成的 [../hooks/](../hooks/) 单页（每个 `*.mjs` 一页）
