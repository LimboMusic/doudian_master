# Feature：`edit-draft-goods`（编辑草稿商品并发布（改标题/无品牌/裁主图/年龄/删详情图/发布））

> 本文档面向：**新手读懂用途** + **AI 按 MCP 做实测**。上方摘要随源码自动更新；下方「手册区」可人工润色。

<!-- AUTO:FEATURE_DOC -->
> **本区块由仓库 hook / `node harness/lib/sync-feature-mcp-docs.mjs` 根据源码自动生成**，请勿手工编辑；要写补充说明请改下方「手册区」。

## 同步摘要（机读）

- **id**：`edit-draft-goods`
- **名称**：编辑草稿商品并发布（改标题/无品牌/裁主图/年龄/删详情图/发布）
- **源码目录**：`src/features/edit-draft-goods/`
- **相关文件**：src/features/edit-draft-goods/index.ts、src/features/edit-draft-goods/move-list-fetcher.ts、src/features/edit-draft-goods/state.ts、src/features/edit-draft-goods/ui-pipeline.ts

### 源码顶部说明（摘录）

```text
计算抖店平台字符数：中文/全角=2，【】=1各，ASCII=1
```

### 文中出现的 URL（自动抓取，便于 MCP 对照）

- https://fxg.jinritemai.com/ffa/g/create
- https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList

### 涉及的 `process.env.*`（自动抓取）

`DOUDIAN_PRODUCT_ID`、`DOUDIAN_PRODUCT_IDS`、`EDGE_USER_DATA_DIR`、`EDIT_DRAFT_KEEP_IMAGES`、`EDIT_DRAFT_MAX_RETRIES`、`EDIT_DRAFT_PREFIX`、`RESET_PRODUCT_ID`

### CLI 快速对照

```bash
npm run dev -- --feature=edit-draft-goods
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

### 批量模式验证步骤

1. **完全退出 Edge**（含系统托盘后台进程）
2. 确认抖店登录态：`.data/storage-state.json` 存在（编辑草稿用 Chromium + storageState）
3. 确认晓风登录态：本机 Edge 已登录 zzbtool（move list 拉取用）
4. 运行批量模式（不设 product id）：
   ```bash
   npm run dev -- --feature=edit-draft-goods
   ```
5. 观察：Edge 短暂打开晓风 move list → 关闭 → Chromium 逐个编辑草稿
6. 检查 `.data/edit-draft-state.json` 是否写入 `done` / `retries` / `failed`
7. Web 控制台：状态快照卡片 + 逐条商品处理结果列表

### 重置失败商品

```bash
RESET_PRODUCT_ID=<商品ID> npm run dev -- --feature=edit-draft-goods
```

<!-- END:MANUAL:FEATURE_DOC -->
