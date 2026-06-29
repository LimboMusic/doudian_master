## 为什么 (Why)

`edit-draft-goods` 目前需手动指定 `DOUDIAN_PRODUCT_ID`，每次铺货后须人工逐一填写商品 ID，效率低且容易遗漏。晓风 move list 已记录所有铺入草稿箱的商品及其状态，具备作为权威 ID 来源的条件。现在 feature 已验证可运行，时机成熟升级为全自动批量模式。

## 变更内容 (What Changes)

- **新增**：`edit-draft-goods` 在未指定 `DOUDIAN_PRODUCT_ID` / `DOUDIAN_PRODUCT_IDS` 时，自动用 Edge 打开晓风 move list，翻页读取所有「草稿箱」状态的抖店商品 ID
- **新增**：本地状态文件 `.data/edit-draft-state.json` 追踪每个 ID 的处理结果（done / retries / failed）
- **新增**：批量循环逻辑——跳过已完成 ID，对失败 ID 计重试次数，超过上限标为 `failed` 并打印汇总
- **新增**：Web UI 在运行前展示状态快照（done/retrying/failed 各几个），运行时每处理一个商品 emit 一条进度 step
- **保留**：`DOUDIAN_PRODUCT_ID` / `DOUDIAN_PRODUCT_IDS` 快速模式继续兼容，跳过 move list 拉取

**可上线标准 (Shippable)**：执行 `npm run dev -- --feature=edit-draft-goods`（不设任何 product id 环境变量），Edge 自动打开晓风 move list，读取草稿 ID 后逐个编辑，Web UI 显示进度，`.data/edit-draft-state.json` 写入结果。离线校验：`npm run test` 绿。

## Capabilities

### New Capabilities

- `move-list-fetcher`：使用 Edge persistent profile 自动打开晓风 move list，翻页读取所有「草稿箱」抖店商品 ID，返回 ID 数组
- `draft-state-tracker`：读写 `.data/edit-draft-state.json`，维护 done / retries / failed 三态，支持 `RESET_PRODUCT_ID` 重置单条记录
- `batch-edit-orchestrator`：批量编排逻辑——从 move list 拉 ID、与状态文件对比、循环处理、写回结果、打印汇总
- `batch-edit-web-progress`：Web UI 进度展示——启动时渲染状态快照，运行时实时更新每个商品的处理结果

### Modified Capabilities

（无 spec 级行为变化）

## Impact

- **受影响 feature**：`edit-draft-goods`（`src/features/edit-draft-goods/`）——run 方法升级为批量编排入口
- **新增文件**：`src/features/edit-draft-goods/move-list-fetcher.ts`、`src/features/edit-draft-goods/state.ts`
- **CLI 注册表**：无变化，feature id 不变
- **引擎**：新增 `engine: "edge-persistent"` 依赖（move list 拉取阶段），与 `xf-ali-find-low-goods` 一致
- **storage-state / 登录态**：move list 拉取使用 Edge persistent profile，不依赖 `storage-state.json`
- **新增环境变量**：`EDIT_DRAFT_MAX_RETRIES`（默认 3）、`RESET_PRODUCT_ID`（可选）
- **运行时数据**：`.data/edit-draft-state.json`（gitignored）
- **Web 组件**：`web/src/components/features/EditDraftGoodsProgress.tsx` 扩展进度展示逻辑
- **文档**：`src/features/edit-draft-goods/README.md`、`tests/mcp/features/edit-draft-goods.md` 需同步更新

## 非目标 (Non-goals)

- 不自动触发铺货流程（由 `xf-ali-find-low-goods` 负责，本 change 只处理已在草稿箱的商品）
- 不支持多店铺并发处理
- 不提供 Web UI 手动触发「从 move list 刷新 ID」按钮（命令行运行即自动刷新）
