---
updated_at: "2026-07-17 00:21 +08:00"
---

# doudian-master — Knowledge Base

> 抖店后台自动化的产品工程知识库。个人起步，面向团队演进。
> Vault 位置: `doudian_master/obsidian-kb/` | 同步方式: git

## Features

| Feature | id | 状态 | 入口 |
|---------|----|------|------|
| 寻款·阿里找低价货 | `xf-ali-find-low-goods` | 运营中 | [[Features/xf-ali-find-low-goods/README]] |
| 同行潜力商品监控 | `competitor-monitor` | 规划中 | [[Features/competitor-monitor/README]] |
| 登录态 | `login` | 稳定 | `src/features/login/` |
| 会话校验 | `session-verify` | 稳定 | `src/features/session-verify/` |
| 后台看板 | `dashboard` | 实现中 | `src/features/dashboard/` |
| 飞鸽工作台 | `feige-workspace` | 实现中 | `src/features/feige-workspace/` |
| 串联冒烟 | `chain-smoke` | 工具 | `src/features/chain-smoke/` |

> 新增 feature → 复制 `_Templates/Feature/` → 粘贴到 `Features/<id>/`，并按 [[Platform/Repo Layout]] 在 CLI 注册。

## 全局 Open Issues

| # | Feature | 问题 | 优先级 | 状态 |
|---|---------|------|--------|------|
| G001 | xf-ali-find-low-goods | （示例）选品阈值偶发漂移 | P2 | open |

## 平台 & 基础设施

- [[Platform/OpenSpec]] — 两阶段变更工作流（propose → implement → archive）
- [[Platform/Harness]] — session 生命周期、HANDOFF、stop gate
- [[Platform/Code Standards]] — TypeScript / 命名 / 注释 / 提交规范入口
- [[Platform/Repo Layout]] — 仓库目录结构与 feature 接线方式

## 快速导航

| 我想… | 去哪里 |
|-------|--------|
| 追踪 OpenSpec 变更 | [[Platform/OpenSpec]] |
| 记一个 feature 运行/bug | `Features/<id>/Run Log` |
| 看仓库结构 / 怎么加 feature | [[Platform/Repo Layout]] |
| 看代码规范 | [[Platform/Code Standards]] |
| 新建下一个 feature | `_Templates/Feature/` → 复制到 `Features/<id>/` |

---
*Last updated: 2026-07-17 00:13 +08:00*
