# competitor-monitor（同行监控日报 · observe）

只读每日观察工作流：罗盘榜单 → 发现漏斗 → 抖音同款/弱店 → 晓风货源成本 → 质量门槛 + 有界 Agent → 观察/正式推荐报告。

## 入口

| 入口 | 用法 |
|------|------|
| CLI | `npm run dev -- --workflow=competitor-monitor-daily --mode=observe [--intent=daily_observe\|repair_probe\|new_formal_snapshot] [--formalSnapshotAuditReason=…] [--fixture=normal] [--force] [--runId=] [--action=start\|resume\|status\|repair\|explain]` |
| Feature 包装 | `npm run dev -- --feature=competitor-monitor`（同 Store，默认 fixture） |
| Web | `/operations/today` · `/operations/competitor-monitor` · `/operations/runs/:runId` · `/operations/reports` |
| Skill | `.agents/skills/competitor-monitor-operations/` |
| 定时（默认关） | `node scripts/competitor-monitor-daily-schedule.mjs`（需 `COMPETITOR_MONITOR_SCHEDULE_ENABLED=1`） |

统一事实源：`runOperationWorkflow` + `.data/competitor-monitor/` WorkflowStore。

## 操作意图

| Intent | 含义 |
|--------|------|
| `daily_observe` | 同日唯一正式观察 Run（默认；可幂等复用） |
| `repair_probe` | 同日修复探测：只写辅助证据/快照，不更新正式推荐指针 |
| `new_formal_snapshot` | 经审计原因新建正式快照 Run（需 `--formalSnapshotAuditReason=`） |

`--force` 仍可用，但新代码优先显式 `--intent=`。

## 三轴状态

Run 同时保存三组独立状态（报告/Web/CLI 显示中文）：

- **执行** `executionStatus`：执行中 / 已完成 / 失败 / 已取消
- **质量** `qualityStatus`：完整 / 部分完成 / 已降级
- **推荐** `recommendationStatus`：可正式推荐 / 历史积累中 / 暂不具备推荐资格

兼容字段 `status` 由三轴投影，不得单独作为正式推荐结论。`latestDailyPath` 指向观察报告；`latestCompletePath` 仅在 `eligible` 时更新。

## 质量门槛

- Run 级：执行完整性、证据完整性、来源可用性、字段覆盖（健康指标）、指针一致性
- 候选级：身份、历史、信号、严格同款（confirmed 店铺 ≥3 或 ≥2 同步增长）、A 级货源、**完整成本上界**、价格可复制、风险
- 总体覆盖率**不能**抵消任何候选硬门槛
- 品牌/IP：有「非官方旗舰店在售」已验证证据时仅解除品牌/IP 自动否决

## 发现漏斗

```text
多来源原始发现（≤1000）→ 去重 + 40% 来源配额 → 轻量 shortlist（≤100，约 20%）→ 深挖（≤5）
```

审计产物：`evidence/discovery-funnel.json`。Appium / 晓风 / Agent 只处理深挖池。

## 只读边界

- **允许**：读证据、截图、计算、报告、审计、显式 `refresh_share_link`。
- **禁止**：上架/编辑/发布、改价库存营销、关用户 Edge、原地改写历史 HTML / 正式快照。
- 人工反馈（跟进/继续观察/排除/证据不足）只调次日深挖优先级，**不能**绕过硬门槛。

## 数据源

- Compass：Playwright storage-state 或 DPAPI credential（`.data/secrets/`）
- Douyin：Appium adapter（fixture / live）
- Xiaofeng/1688：Edge persistent profile（占用则降级 partial）
- 启动前资源矩阵：`evidence/resource-matrix.json`（Compass / Appium / 晓风 Edge / 登录态 / 时间窗口）

## 产物

- Run：`.data/competitor-monitor/runs/{runId}/`
- Live 规范化候选包：`evidence/normalized-observation.json`（fixture Run 仍用 `evidence/fixture.json`）
- 门槛：`evidence/gate-evaluations.json`；部分/降级时 Run 上挂 `nextRunPlan`（≤3 项）
- HTML：`reports/competitor-monitor/{reportDate}/{runId}/index.html`
- **打开方式（本地）**：经 API 静态挂载  
  `http://127.0.0.1:3847/reports/competitor-monitor/{reportDate}/{runId}/index.html`  
  （`npm run ui:dev` 的 Vite `5173` **不会**代理 `/reports`，同路径会落入 SPA 白屏；请用 3847 或报告页「打开报告」链接。）
- 指针：`.data/competitor-monitor/pointers.json`（latest 观察 vs latest-complete 正式推荐）

## 配置

非敏感预算见 `src/features/competitor-monitor/config.ts`：`maxRawDiscoveredCandidates`、`maxLightweightShortlist`、`maxSingleSourceShareOfRaw`、`maxDeepCandidatesPerDay`。  
环境变量见 `.env.example` 中 `COMPETITOR_MONITOR_*`。测试截止时间可用 `COMPETITOR_MONITOR_IGNORE_CUTOFF=1`。

## 失败恢复

- 同日 `daily_observe` 幂等复用；`--intent=repair_probe` 补证据不写正式快照。
- `--action=resume --runId=` 只跑未完成 Step。
- 17:00 Asia/Shanghai 后禁止新 Step；已跑原子 Step 可收尾为 partial，并生成 `nextRunPlan`。

## 验证状态（2026-07-28）

| Gate | 状态 |
|------|------|
| Gate A / Tracer 2–5 + quality-contract | PASS（`npm run test:competitor-monitor`） |
| Web + Operations API | PASS（本地构建） |
| Skill / CLI intent + 三轴 | PASS（文档已更新） |
| Fixture Gate C run | PASS · `c9781892-66d0-48ef-87d9-ad681c3acb12` |
| Live observe smoke（质量契约） | 待真实登录态环境核对；不代替连续正式日 soak |
| Live 3-day soak / schedule enable | 待人工环境；automation 默认禁用 |
