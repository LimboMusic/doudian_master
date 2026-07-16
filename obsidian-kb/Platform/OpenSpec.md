---
updated_at: "2026-07-17 00:21 +08:00"
---

# OpenSpec

> 两阶段变更工作流。所有 feature 行为/契约变更都应经过 OpenSpec。
> 配置: `openspec/config.yaml`（schema `spec-driven`，含抖店 context + rules）
> Last updated: 2026-07-17 00:13 +08:00

## 两阶段工作流

```
Phase 1 — 提案（/opsx:propose）
    ↓ 生成 openspec/changes/<name>/
    ↓   proposal.md   — 做什么、为什么
    ↓   design.md     — 技术方案（含集成路径）
    ↓   specs/        — 可测试 requirements
    ↓   tasks.md      — 实现任务列表
    ↓ 不动产品代码

Phase 2 — 确认实现（确认实现 / /opsx:implement）
    ↓ Claude 按 tasks.md 修改 src/ 代码
    ↓ 标记完成 [x]

Archive（/opsx:archive）
    ↓ sync specs → openspec/specs/
    ↓ 更新 feature 文档（src/features/<id>/README.md、tests/mcp/...）
    ↓ 归档 change → openspec/changes/archive/
```

## 抖店项目约定

- 工件正文用简体中文；结构关键词（Requirement / Scenario / SHALL / WHEN/THEN / ADDED…）保持英文。
- 默认交付模式 **端到端可跑**：apply 后能从 CLI `tsx src/cli.ts -- --feature=<id>` 跑通；纯基建用 **交付模式: foundation-only** 显式声明。
- capability（kebab-case）一般对齐 feature id，如 `xf-ali-find-low-goods`。
- 完整 context 与各 artifact 的写作规则见 `openspec/config.yaml`。

## 常用命令

```bash
openspec new change <name>      # 新建 change 目录
openspec list                   # 列出进行中的 changes
openspec list --specs           # 列出已沉淀的 specs
openspec validate <name>        # 校验某个 change
openspec archive <name>         # 归档
```

## Changes 状态

| Change | 状态 | 进度 |
|--------|------|------|
| （暂无） | — | — |

## 与 Obsidian 的关系

```
Obsidian 是 OpenSpec 的上游：
    Obsidian 里分析问题、形成方案
        ↓ 想清楚了
    /opsx:propose → 生成 OpenSpec artifacts
        ↓ Claude 实现
    Archive → 同步回这里的 Changes 状态表
```

## 相关笔记

- [[Harness]] — 会话热状态与 stop gate
- [[Repo Layout]] — feature 接线
