# Feature：`set-coupon-goods`（优惠券添加商品（8折券模板））

> 本文档面向：**新手读懂用途** + **AI 按 MCP 做实测**。上方摘要随源码自动更新；下方「手册区」可人工润色。

<!-- AUTO:FEATURE_DOC -->
> **本区块由仓库 hook / `node harness/lib/sync-feature-mcp-docs.mjs` 根据源码自动生成**，请勿手工编辑；要写补充说明请改下方「手册区」。

## 同步摘要（机读）

- **id**：`set-coupon-goods`
- **名称**：优惠券添加商品（8折券模板）
- **源码目录**：`src/features/set-coupon-goods/`
- **相关文件**：src/features/set-coupon-goods/index.ts、src/features/set-coupon-goods/ui-pipeline.ts

### 源码顶部说明（摘录）

```text
模板优惠券 ID（商品优惠券 打8折）
```

### 文中出现的 URL（自动抓取，便于 MCP 对照）

- https://fxg.jinritemai.com/ffa/marketing/coupon/home?tab=manage

### 涉及的 `process.env.*`（自动抓取）

`DOUDIAN_PRODUCT_ID`

### CLI 快速对照

```bash
npm run dev -- --feature=set-coupon-goods
```

### 注册表

- 本 Feature 在 **`tests/mcp/contracts/features-mcp-registry.ts`** 中登记；离线对齐见 **`npm run test`**。

### MCP 推荐顺序（给 AI 的步骤骨架）

- （无专用骨架）按源码 `run()` 顺序自拟 MCP 步骤。

### MCP 实录要求

- 结论写入 **`.data/mcp-session-records/`**，模板 **`docs/script/code/mcp-session-record.md`**。
- Playwright MCP 工具名以 Cursor 启用 **`user-playwright`** 为准（如 `browser_navigate` / `browser_snapshot` / `browser_run_code_unsafe`）。

<!-- END:AUTO:FEATURE_DOC -->

<!-- MANUAL:FEATURE_DOC -->

（请在此编写小白说明与 AI 测试要点）

<!-- END:MANUAL:FEATURE_DOC -->
