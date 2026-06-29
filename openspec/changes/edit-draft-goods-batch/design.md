## 背景 (Context)

`edit-draft-goods` 当前实现（`src/features/edit-draft-goods/index.ts`）是单商品模式：从环境变量读取 `DOUDIAN_PRODUCT_ID` 或 `DOUDIAN_PRODUCT_IDS`，调用 `run(productId, ...)` 处理一个商品。没有自动发现待处理商品的能力，也没有跨 session 的状态持久化。

晓风 move list（`https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList`）是「哪些商品已铺入草稿箱」的权威来源，使用 `tr.n-data-table-tr` 表格渲染，第 8 列（index 7）混合输出「抖店商品 ID + 铺货状态文字」。经实测，用 Edge persistent profile 打开该页面可正确渲染列表数据；DOM 提取正则 `/(\d{15,})/` 可可靠识别 ID，「草稿箱」关键词过滤状态。

## 目标 / 非目标 (Goals / Non-Goals)

**Goals:**
- 无需手动指定 ID，运行时自动从 move list 拉取所有草稿 ID
- 跨 session 状态持久化，避免重复处理已完成商品
- 失败自动重试（上限 3 次），超限标记 `failed` 并汇总报告
- Web UI 展示批量处理进度

**Non-Goals:**
- 不修改 `DOUDIAN_PRODUCT_ID` / `DOUDIAN_PRODUCT_IDS` 快速模式的行为
- 不并发处理多个商品
- 不自动关闭 Edge（冲突时报错，由用户手动处理）

## 技术决策 (Decisions)

### 决策 1：move list 拉取使用独立 Edge 会话，不复用 Playwright 主 page

- **选择**：在 feature `run` 开始时，若无手动 ID 输入，先用 `launchEdgePersistentContext()` 打开 move list 读取 ID 后关闭 Edge，再用标准 `launchContext()` 处理商品
- **备选**：在同一 Playwright session 内先跳转 move list 再跳转抖店编辑页
- **理由**：move list 依赖 zzbtool.com 的 dyApi token（存在 Edge cookies），标准 `storage-state.json` 无该 token。两个阶段的域名和登录态完全独立，分开最清晰，且符合现有 `xf-ali-find-low-goods` 的 `engine: "edge-persistent"` 模式

### 决策 2：状态文件存 `.data/edit-draft-state.json`，结构为平铺 JSON

```json
{
  "done": ["id1", "id2"],
  "retries": { "id3": 2 },
  "failed": ["id4"]
}
```

- **备选**：JSONL 追加写（append-only log）
- **理由**：记录总量有限（数十条），每次覆盖写简单可靠，手动编辑直观。JSONL 的追加优势在此场景无意义

### 决策 3：状态逻辑单独提取为 `state.ts`，move list 拉取提取为 `move-list-fetcher.ts`

- **理由**：`index.ts` 只做编排（读状态、过滤、循环、写状态），单测和手动调试各模块可独立进行

### 决策 4：Edge 未退出时直接报错中断，不自动 kill

- **理由**：自动 kill 有丢失用户工作的风险；报错信息明确提示后用户 5 秒内可自行关闭

### 决策 5：Web UI 通过现有 `__JOB_STEP__` 日志管道传递状态，不新增 API 端点

- **选择**：启动时 emit 一条 `state_snapshot` step（含 done/retrying/failed 计数），每处理一个商品 emit 一条 `process_item` step
- **理由**：Web 管道已成熟，复用零成本；无需改 Express server

## 集成路径 (Integration path)

```
CLI (src/cli.ts)
  └─ feature.run({ page, browserContext, ... })    ← FeatureModule 接口
       └─ src/features/edit-draft-goods/index.ts   ← 编排入口
            ├─ move-list-fetcher.ts                ← launchEdgePersistentContext → 读 DOM → 关闭
            ├─ state.ts                            ← 读写 .data/edit-draft-state.json
            └─ run(productId, ...)                 ← 原有单商品 Playwright 逻辑（不变）
```

Web 进度流：
```
index.ts (log.info __JOB_STEP__)
  → src/server stdout pipe
  → web/src/lib/parse-job-steps.ts (EditDraftGoodsProgressFold)
  → web/src/components/features/EditDraftGoodsProgress.tsx
```

## 风险与权衡 (Risks / Trade-offs)

- **[风险] Edge 未退出导致拉取失败** → 报错信息明确，用户手动关 Edge 后重跑即可
- **[风险] move list 页面结构变更（晓风升级）** → `move-list-fetcher.ts` 集中维护选择器，变更时只需改一处；可加 fallback：DOM 提取失败时打印警告，继续处理已有状态文件中的待重试 ID
- **[风险] 状态文件写入中途进程崩溃** → 每处理完一条立即写文件（非批量写），最多重复处理一条，`edit-draft-goods` 本身幂等（同一商品重复处理只是覆盖保存）
- **[权衡] Edge 两阶段启动增加 ~10s 启动时间** → 可接受；仅在无手动 ID 输入时触发

## 迁移计划 (Migration Plan)

无破坏性变更。`DOUDIAN_PRODUCT_ID` / `DOUDIAN_PRODUCT_IDS` 快速模式保持不变。新增的 `.data/edit-draft-state.json` 首次运行时自动创建（done/retries/failed 均为空）。`.env.example` 新增 `EDIT_DRAFT_MAX_RETRIES` 占位注释。
