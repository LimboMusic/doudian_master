## ADDED Requirements

### Requirement: 操作意图与正式快照边界
系统 SHALL 支持 `daily_observe`、`repair_probe` 和 `new_formal_snapshot` 三种操作意图。只有合格的 `daily_observe` 或经审计的 `new_formal_snapshot` 可以写入正式快照；`repair_probe` MUST 只写辅助证据或辅助快照。

#### Scenario: 同日修复缺失证据
- **WHEN** 用户对当天已存在 Run 执行 `repair_probe`
- **THEN** 系统保留正式快照计数不变，并将新产物标记为辅助证据/快照

### Requirement: 资源矩阵与来源级降级
系统 SHALL 在 Run 启动前评估 Compass、Android/Appium、晓风 Edge/profile、登录态和剩余时间；来源不可用时 MUST 按来源降级并保留真实已得数据。

#### Scenario: Appium 不可用
- **WHEN** 资源预检发现 Android/Appium 不可用
- **THEN** 系统跳过抖音深挖、将抖音标为已降级、保留其他来源数据，并阻止候选进入正式推荐

#### Scenario: 时间窗口结束
- **WHEN** 当前时间达到 17:00 或不足以安全开始新的原子 Step
- **THEN** 系统不得启动新 Step，只收尾已启动 Step 并生成 partial 报告

### Requirement: 部分报告的下一次最小动作
系统 SHALL 为每个 partial 或 degraded 报告生成最多 3 项、按优先级排序的 `nextRunPlan`；每项 MUST 说明目标、缺失门槛、建议操作、预计证据和不自动执行原因。

#### Scenario: 生成历史不足的下一次计划
- **WHEN** 候选因正式历史不足而未能推荐
- **THEN** `nextRunPlan` 建议等待下一正式日或最小补采，不得使用旧快照或辅助快照补足历史

### Requirement: live 与 fixture 产物隔离
系统 MUST 将新的 live 规范化候选产物写为 `evidence/normalized-observation.json`；`evidence/fixture.json` 仅允许 fixture Run 使用，并带有明确的 `fixtureId`。

#### Scenario: 生成新的 live Run
- **WHEN** observe 流程以真实来源运行且未指定 fixture
- **THEN** manifest 和报告证据引用 `normalized-observation.json`，不得引用 `fixture.json`
