# Feature：`competitor-monitor`（同行监控日报 · 只读 observe）

> 本文档面向：**新手读懂用途** + **AI 按 MCP / CLI 做实测**。上方摘要可随 hook 同步；下方「手册区」含只读边界与 smoke 步骤。

<!-- AUTO:FEATURE_DOC -->
> **本区块由仓库 hook / `node harness/lib/sync-feature-mcp-docs.mjs` 根据源码自动生成**，请勿手工编辑；要写补充说明请改下方「手册区」。

## 同步摘要（机读）

- **id**：`competitor-monitor`
- **名称**：同行监控日报（只读 observe）
- **源码目录**：`src/features/competitor-monitor/`
- **相关文件**：src/features/competitor-monitor/index.ts、src/features/competitor-monitor/workflow.ts

### CLI 快速对照

```bash
# Feature 包装（默认 fixture=normal）
npm run dev -- --feature=competitor-monitor

# 统一工作流入口（推荐）
npm run dev -- --workflow=competitor-monitor-daily --mode=observe
COMPETITOR_MONITOR_FIXTURE=normal npm run dev -- --workflow=competitor-monitor-daily
```

### 注册表

- 本 Feature 在 **`tests/mcp/contracts/features-mcp-registry.ts`** 中登记；离线对齐见 **`npm run test`**。

### MCP 实录要求

- 结论写入 **`.data/mcp-session-records/`**，模板 **`docs/script/code/mcp-session-record.md`**。
- Web 控制台验收用 Cursor 浏览器 MCP；勿把 Cookie / storage-state / 凭据写入记录。

<!-- END:AUTO:FEATURE_DOC -->

<!-- MANUAL:FEATURE_DOC -->

## 只读边界（observe）

- **允许**：读取罗盘/抖音/晓风证据、截图、计算、生成 HTML 报告与审计。
- **禁止**：上架、发布、编辑商品、改价、改库存、改营销、下单、回滚，或任何外部写操作。
- `refresh_share_link` 为显式触发的只读子 Step，不得改写历史 HTML / 正式快照。
- Web / Skill / CLI 必须调用同一 `runOperationWorkflow` 与 WorkflowStore，不得另建状态源。

## Fixture smoke（离线，无需登录态）

1. 确认黄金 fixture 存在：`tests/fixtures/competitor-monitor/`。
2. 运行：
   ```bash
   COMPETITOR_MONITOR_FIXTURE=normal COMPETITOR_MONITOR_IGNORE_CUTOFF=1 npm run dev -- --workflow=competitor-monitor-daily --intent=daily_observe
   ```
3. 记录终端输出的 `runId`；检查：
   - `.data/competitor-monitor/runs/{runId}/run.json`（`triAxis` / `operationIntent`）
   - `evidence/fixture.json`（fixture Run）或 live 的 `evidence/normalized-observation.json`
   - `evidence/gate-evaluations.json`、`report/report-manifest.json`
4. 可选：`COMPETITOR_MONITOR_FIXTURE=agent-fail` 验证 partial + resume；`--action=repair --runId=` 验证 `repair_probe` 不更新正式指针。
5. 专项测试：`npm run test:competitor-monitor`（含 `quality-contract.test.ts`）。

## Web 控制台 smoke

1. `npm run ui:dev`（API `:3847`，前端 `:5173`）。
2. 打开 `/operations/today`，确认今日 **观察** 与 **正式推荐** 两个报告入口可区分。
3. 打开 `/operations/runs/:runId`，确认三轴中文状态、资源矩阵、`nextRunPlan`、发现漏斗摘要可见。
4. HTML 报告：门槛 chip 可用键盘 focus / 点击固定，不只依赖颜色。
3. `/operations/competitor-monitor` 启动或 resume；`/operations/runs/:runId` 查看 Step。
4. 对候选提交 `跟进 / 继续观察 / 排除 / 证据不足`，刷新后审计可见；反馈不得绕过硬门槛。

## Live smoke（需环境）

- 罗盘：有效 storage-state 或加密 credential。
- Appium：已授权设备；晓风：独立 Edge profile（勿强关用户 Edge）。
- 单候选后最多 5 候选 Gate C；确认无 write capability 审计。

<!-- END:MANUAL:FEATURE_DOC -->
