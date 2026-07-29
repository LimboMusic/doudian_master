## Context

`competitor-monitor-daily` 已持久化 Run、Step、证据和 HTML 报告，但 `OperationRun.status`、报告 manifest 和指针无法完整区分执行完成、来源降级、观察结果与正式推荐。候选发现也直接受 `maxDeepCandidatesPerDay=5` 影响，缺少“大池发现、轻量筛选、有限深挖”的明确边界。

本 change 仍是本机、`observe`-only 流程。外部来源包括 Compass、Appium/Douyin 和晓风/1688；资源、登录态和设备均可能不可用，系统必须保留真实事实而不是填补缺失。

## Goals / Non-Goals

**Goals:**

- 以 Run 级和候选级事实模型表达观察报告、正式推荐和质量门槛。
- 让 Web/HTML 用中文显示状态，并以 hover/focus 提供一致、可访问的解释与证据定位。
- 允许高容量原始候选发现，但通过分层预算保护移动端、Edge 和 Agent 深挖资源。
- 让同日恢复、修复、正式快照、来源降级和后续最小动作可审计。

**Non-Goals:**

- 不增加外部写操作或自动批准任何选品、铺货和营销动作。
- 不保证任何单一来源返回上千商品，也不把高容量发现等同于高容量深挖。
- 不重写已有 adapter 的登录或采集机制；只在统一运行时收敛其状态、预算和产物语义。

## Decisions

### 1. 采用三轴 Run 表达与双报告指针

Run 保留执行生命周期 `executionStatus`，另增加 `qualityStatus` 和 `recommendationStatus`。兼容期内现有 `status` 由三轴投影，不得单独作为正式推荐结论。

- `executionStatus`: `running/completed/failed/cancelled`
- `qualityStatus`: `complete/partial/degraded`
- `recommendationStatus`: `eligible/warming_up/blocked`

`latestDailyPath` 指向当天最新观察报告；`latestCompletePath` 仅指向最近 `eligible` 的正式推荐报告。备选方案是继续使用单一 `status` 与 `formalReportSelected`，但它无法表达“流程完成、质量降级、仍在积累历史”。

### 2. 质量矩阵分为 Run 级与候选级

Run 级验证步骤终态、manifest/evidence 引用、来源状态、总体覆盖率和指针一致性。候选级以身份、历史、同款、货源、完整成本、价格/利润、信号与风险决定推荐资格。覆盖率仅作为健康指标，不能抵消任何候选硬门槛。

规则模块输出结构化 `GateEvaluation`，包括稳定 gate id、中文标签、状态、实际值、原因码、证据引用和下一步建议；HTML/Web 不重复推导业务规则。

### 3. 同日操作显式区分

`daily_observe` 创建或恢复当天唯一正式观察 Run；`repair_probe` 只写辅助快照/证据；`new_formal_snapshot` 仅在新上海自然日与前一正式快照间隔 18–30 小时后写入，手动触发必须携带审计原因。`force` 被替换为显式操作意图，避免重复 Run 污染历史。

### 4. 资源预检是来源级策略输入

运行前生成资源矩阵（Compass、Appium、晓风 Edge、登录态、时间）。Compass 无真实候选时停止深挖；移动端和晓风不可用时分别降级其来源并继续可用来源；17:00 后不启动新原子 Step。预检仅检查，不关闭或接管用户会话。

### 5. 高容量发现采用漏斗预算

新增可版本化配置：`maxRawDiscoveredCandidates=1000`、`maxLightweightShortlist=100`、`maxDeepCandidatesPerDay=5`。这些数值均为上限，不是必须填满的目标；轻量候选数为 `min(100, ceil(原始发现数 × 20%))`，深挖池为 `min(5, 轻量候选数)`。流程为：

```text
多类目 / 分页 / 搜索来源
  -> 原始发现池（来源、页码/查询、采集时间）
  -> 跨来源去重与基础风险筛选
  -> 轻量排序候选池
  -> 有限深挖（Appium / 晓风 / Agent）
```

每个被淘汰或合并的候选保存来源和去重理由。单一来源达到上限时记录 `discovery_source_exhausted`，不伪造更多商品；来源不足时保留实际数量，不为填满配额而重复或放宽去重。无稳定商品 ID 时，只有标题核心词、价格带、主图/规格指纹均接近才合并；仅部分命中则保留不同候选并标记待复核。

单一类目、搜索词或榜单默认最多占原始发现池的 40%。其他来源不足时，协调器可回填未使用配额，但必须记录配额来源、回填原因和最终入池理由。

### 6. 将 live 规范化产物与 fixture 隔离

live Run 的读写路径迁移到 `evidence/normalized-observation.json`；fixture Run 才使用 `evidence/fixture.json` 并具有 `fixtureId`。读取时短期兼容旧 live Run 的旧路径，但新写入、manifest、错误消息和报告证据必须使用新路径。

### 7. 中文解释由同一 gate payload 驱动

报告和 Web 显示中文状态、实际值、原因与下一步；hover/focus 为短解释，点击可固定展开证据。触屏与键盘使用同一内容，不能只有颜色或 tooltip 才能了解失败原因。

### 8. 轻量排序使用可解释的词典式规则

轻量候选不使用可抵消风险的黑盒总分。协调器按以下顺序比较：市场增长/榜单表现、搜索需求或需求供给比、价格带与本店适配、基础风险与数据完整度；来源多样性只用于同分打散。每个候选必须保存入选或淘汰理由及对应输入证据。

## Integration path

```text
src/cli.ts / Operations API / competitor-monitor-operations Skill
  -> runOperationWorkflow
    -> runtime policy + resource preflight + operation intent
      -> competitor-monitor workflow
        -> discovery funnel -> deep-dive adapters -> GateEvaluation
          -> report manifest + HTML/Web pointers + nextRunPlan
```

主要调用点为 `src/features/competitor-monitor/workflow.ts`、`src/operations/runtime/runner.ts`、`src/features/competitor-monitor/report/index.ts`、`src/server/operations-routes.ts` 和 `web/src/pages/operations/`。配置从 `src/features/competitor-monitor/config.ts` 加载；不新增敏感 `.env` 变量。

## Risks / Trade-offs

- [多来源发现造成重复或噪声] → 保存来源/去重证据，轻量筛选后再消耗深挖预算。
- [三轴状态与旧 status 不一致] → 引入兼容投影、迁移测试和 manifest 版本化，不改写历史报告。
- [覆盖率高但关键证据缺失] → 始终同时显示关键门槛与总体覆盖率。
- [资源预检错误阻断可用来源] → 来源级降级而非全局失败；仅 Compass 无候选和时间截止阻断深挖。
- [品牌/IP 非官方在售被误当合规证明] → 该证据仅解除自动品牌/IP 否决，不能解除资质、身份、SKU、成本或货源门槛。

## Migration Plan

1. 先引入领域类型、gate payload、操作意图和新 evidence 路径的兼容读取。
2. 更新工作流、运行时和报告/Web 渲染，补齐中文状态与指针策略。
3. 接入漏斗发现配置与审计，保持深挖预算默认不扩大。
4. 通过 fixture、离线契约和真实 observe smoke 验证；失败时保持旧报告可读并回退到旧路径读取，不回写历史 Run。

## Open Questions

- 无。
