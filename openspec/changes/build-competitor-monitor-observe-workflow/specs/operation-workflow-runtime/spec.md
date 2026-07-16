## ADDED Requirements

### Requirement: 统一且幂等的工作流入口
系统 SHALL 提供 `runOperationWorkflow` 作为 Web、Skill、手动和定时触发的统一入口，并以 `workflowId + shopId + reportDate` 作为默认幂等键。

#### Scenario: 同日重复启动
- **WHEN** 同一店铺在同一报告日期重复启动 `competitor-monitor-daily`
- **THEN** 系统返回已有主 Run 并继续或展示其状态，而不是并发创建重复采集 Run

#### Scenario: 显式强制重跑
- **WHEN** 调用方显式提供 `force` 创建补跑
- **THEN** 系统创建新的 Run ID，并保留此前所有 Run 和正式报告选择记录

### Requirement: Run 和 Step 可恢复
系统 MUST 持久化 Run、Step、依赖、尝试次数、时间、错误分类、策略版本、警告和产物引用，使进程退出后仍能恢复。

#### Scenario: 进程中断后恢复
- **WHEN** 工作流在采集中被强制终止并再次以同一 Run ID 执行 `resume`
- **THEN** 系统从失败、缺失或未完成的 Step 继续，不重复已成功且幂等的步骤

### Requirement: 数据源降级与状态报告
系统 SHALL 将数据源标记为 `available / degraded / unavailable`，并在部分来源失败时生成 `partial` 报告，而不是伪造完整结果。

#### Scenario: 晓风不可用
- **WHEN** 电商罗盘采集成功但晓风登录态或插件不可用
- **THEN** Run 以 `partial` 完成，保留市场候选并明确缺少可执行货源和成本结论

### Requirement: observe 模式禁止外部写操作
`observe` 策略 MUST 从代码层拒绝铺货、发布、编辑商品、创建或修改优惠、调价和回退等外部写能力。

#### Scenario: observe 调用写 Feature
- **WHEN** 工作流或 Agent 尝试在 `observe` 模式调用 `edit-draft-goods`、`set-direct-discount`、`set-coupon-goods` 或其他 write capability
- **THEN** 策略门拒绝调用、记录可审计原因，并继续生成不含该副作用的报告

