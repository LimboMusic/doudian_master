---
updated_at: "2026-07-17 16:27 +08:00"
---

# 寻款·阿里找低价货（xf-ali-find-low-goods）

> 在阿里渠道寻找低价货源、辅助选品的自动化 feature。
> Source: `src/features/xf-ali-find-low-goods/`
> Last updated: 2026-07-17 00:13 +08:00

## 状态

| 模块 | 状态 | 备注 |
|------|------|------|
| CLI 注册 | ✅ | `src/features/index.ts`；`npm run xf:low-goods` |
| 实现 | ⚠️ | `src/features/xf-ali-find-low-goods/index.ts`（有未提交改动 + `scripts/xf-probe-draft.ts` 草稿） |
| 离线契约 | ⚠️ | `tests/mcp/features/xf-ali-find-low-goods.md` |

## 快速导航

- 源码: `src/features/xf-ali-find-low-goods/`
- 文档: `src/features/xf-ali-find-low-goods/README.md`
- 探测草稿: `scripts/xf-probe-draft.ts`
- [[Run Log]] — 运行/bug 记录
- [[OpenSpec/Change Log]] — 变更记录

## 运行

```bash
npm run xf:low-goods
# 等价于
tsx src/cli.ts -- --feature=xf-ali-find-low-goods
```

## Open Issues

| # | 问题 | 优先级 | 状态 |
|---|------|--------|------|
| 001 | （示例）选品阈值偶发漂移 | P2 | open |
