## 1. move-list-fetcher 模块

- [x] 1.1 新建 `src/features/edit-draft-goods/move-list-fetcher.ts`，导出 `fetchDraftProductIds(): Promise<string[]>`，使用 `launchEdgePersistentContext()` 打开 move list 页面
- [x] 1.2 实现 Edge 进程检测：启动前检查 msedge 进程，若运行则抛出错误「请先退出 Edge 后重试」
- [x] 1.3 实现 DOM 提取逻辑：选择器 `tr.n-data-table-tr`，第 8 列（index 7）提取 15+ 位数字 ID，过滤含「草稿箱」的行
- [x] 1.4 实现自动翻页：检测「下一页」按钮，循环翻页直到按钮不可用，合并所有页 ID
- [x] 1.5 验证：`PLAYWRIGHT_HEADED=1 npx tsx -e "import('./src/features/edit-draft-goods/move-list-fetcher.js').then(m=>m.fetchDraftProductIds()).then(console.log)"` 输出草稿 ID 数组

## 2. draft-state-tracker 模块

- [x] 2.1 新建 `src/features/edit-draft-goods/state.ts`，定义 `DraftState` 类型和 `loadState()` / `saveState()` 函数，文件路径 `.data/edit-draft-state.json`
- [x] 2.2 实现 `markDone(id)`：追加至 done，移除 retries，立即写文件
- [x] 2.3 实现 `recordFailure(id, maxRetries)`：retries[id] 加 1；达上限则移入 failed 并删除 retries 条目，立即写文件
- [x] 2.4 实现 `resetId(id)`：从 failed 和 retries 移除指定 ID（供 `RESET_PRODUCT_ID` 使用）
- [x] 2.5 实现 `getPendingIds(draftIds, state)`：过滤掉 done 和 failed，返回待处理列表

## 3. batch-edit-orchestrator 接入 index.ts

- [x] 3.1 修改 `src/features/edit-draft-goods/index.ts` 的 `run` 方法：无手动 ID 时调用 `fetchDraftProductIds()` 拉取 ID，加载状态文件，过滤待处理列表
- [x] 3.2 实现批量循环：逐个调用原有 `run(productId, ...)`, try/catch，成功调 `markDone`，失败调 `recordFailure`
- [x] 3.3 处理 `RESET_PRODUCT_ID` 环境变量：循环前调 `resetId`
- [x] 3.4 读取 `EDIT_DRAFT_MAX_RETRIES` 环境变量（默认 3），传入 `recordFailure`
- [x] 3.5 在循环结束后打印汇总：本次处理数、成功数、失败数；若 failed 非空打印警告列表
- [x] 3.6 在 `.env.example` 新增 `EDIT_DRAFT_MAX_RETRIES=3` 和 `# RESET_PRODUCT_ID=` 占位注释

## 4. batch-edit-web-progress Web UI

- [x] 4.1 在 `src/features/edit-draft-goods/ui-pipeline.ts` 新增 step ID：`state_snapshot`、`process_item`，定义对应 meta 类型
- [x] 4.2 在 `index.ts` 批量开始前 emit `state_snapshot` step（含 doneCount / retryingCount / failedCount / pendingCount）
- [x] 4.3 每处理完一个商品 emit `process_item` step（含 productId / result: 'success'|'retry'|'failed' / current / total / retryCount）
- [x] 4.4 在 `web/src/lib/parse-job-steps.ts` 扩展 `EditDraftGoodsProgressFold`，解析 `state_snapshot` 和 `process_item` step
- [x] 4.5 更新 `web/src/components/features/EditDraftGoodsProgress.tsx`：顶部渲染状态快照卡片，下方逐条追加商品处理结果列表

## 5. 文档与验证

- [x] 5.1 更新 `src/features/edit-draft-goods/README.md`：记录新增环境变量、批量模式运行方式、状态文件说明
- [x] 5.2 更新 `tests/mcp/features/edit-draft-goods.md`：补充批量模式手动验证步骤（退出 Edge → 运行 → 检查状态文件）
- [x] 5.3 运行 `npm run build` 确认 TypeScript 零报错
- [x] 5.4 运行 `npm run test` 确认离线契约通过
