---
updated_at: "2026-07-17 16:27 +08:00"
---

# Repo Layout

> 仓库目录结构与 feature 接线方式。
> 主入口仍是根 `README.md`（项目怎么用）；本笔记给 KB 读者一张地图。
> Last updated: 2026-07-17 00:13 +08:00

## 顶层目录

| 路径 | 作用 |
|------|------|
| `src/cli.ts` | CLI 入口，按 `--feature=<id>` 分发 |
| `src/features/index.ts` | Feature 注册表（注册顺序 = 列表顺序） |
| `src/features/<id>/` | 单个 feature，实现 `FeatureModule`（见 `src/features/types.ts`） |
| `src/server/main.ts` | 可选 Express 控制台，触发 CLI |
| `web/` | 可选 Vite + React 前端 |
| `src/mobile/` | 移动端自动化垂直模块（阅读顺序见 `docs/modules/README.md`） |
| `src/utils/config.ts` | 运行时配置（Playwright / storage-state） |
| `openspec/` | OpenSpec 变更工作流（[[OpenSpec]]） |
| `harness/` + `HANDOFF.json` | 会话热状态（[[Harness]]） |
| `obsidian-kb/` | 本知识库 |
| `docs/` | 分层规范文档（[[Code Standards]]） |
| `tests/` | Playwright + MCP 离线契约 |

## 加一个 Feature 的步骤

1. 新建 `src/features/<id>/index.ts`，实现 `FeatureModule`。
2. 在 `src/features/index.ts` 注册。
3. 更新 `tests/mcp/contracts/features-mcp-registry.ts`（与 `npm run test` 离线校验一致）。
4. 写/刷新 `src/features/<id>/README.md`（保存时 Cursor afterFileEdit hook 自动更新 AUTO 区块，或 `npm run sync:feature-docs`）。
5. 补 MCP 实测清单 `tests/mcp/features/<id>.md`。

## 跑命令

```bash
npm run dev                              # tsx src/cli.ts
tsx src/cli.ts -- --feature=<id>         # 跑单个 feature
npm run smoke                            # chain-smoke
npm run build && npm run test            # 构建 + 离线契约校验
```

## 相关笔记

- [[OpenSpec]] — 变更走查
- [[Code Standards]] — 写码规范
