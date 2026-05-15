# 测试与验收（人类可读）

## 在仓库里扮演什么角色

`tests/` 包含 **离线契约脚本**（如 `npm test` 跑的 `verify-offline.ts`）以及 **MCP 真网 playbooks**（`tests/mcp/features/*.md`）。前者门禁 CI；后者需要 Cursor 内 AI + Playwright MCP，在真实浏览器里走抖店流程。

## 项目特点

- **双轨验收**：自动化脚本保证「代码与注册表不自相矛盾」；真网步骤文档保证「关键路径仍能被人类/AI 复跑」。
- **实录落盘**：真网若产生带页面结论的验证，摘要写入 `.data/mcp-session-records/`，模板见 [../../script/code/mcp-session-record.md](../../script/code/mcp-session-record.md)。

## 更长说明（仓库内）

- 目录与流程大图：[tests/ARCHITECTURE.md](../../../tests/ARCHITECTURE.md)
- 入门叙述与例子：[tests/入门指南.md](../../../tests/入门指南.md)
