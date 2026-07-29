## 1. 领域状态与质量门槛

- [x] 1.1 在 `domain/` 与 Operations Run/manifest 类型中增加三轴状态、操作意图、Run/候选 `GateEvaluation` 和 `nextRunPlan` 的版本化 schema。
- [x] 1.2 在 `rules/` 实现 Run 级质量门槛、候选级正式推荐门槛、品牌/IP 非官方在售例外、confirmed 店铺严格同款二选一与完整成本上界规则。
- [x] 1.3 修正严格同款群的可信判定与 `costIsComplete()` 观察期/正式推荐语义，并为原因码和中文解释建立稳定映射。

## 2. 工作流、运行时与证据迁移

- [x] 2.1 在 `src/operations/runtime/` 和 `workflow.ts` 接入 `daily_observe`、`repair_probe`、`new_formal_snapshot`，确保同日修复不写入正式快照。
- [x] 2.2 实现 Compass、Appium、晓风 Edge/profile、登录态和时间窗口的资源预检，并按来源级降级/17:00 截止策略驱动 Run。
- [x] 2.3 为 partial/degraded Run 生成最多三项的结构化 `nextRunPlan`，并将其写入 Run 产物与 Operations API。
- [x] 2.4 将 live 规范化候选包写入 `evidence/normalized-observation.json`，保留旧 Run 的兼容读取，并限制 `fixture.json` 为 fixture Run。

## 3. 高容量发现漏斗

- [x] 3.1 在 `config.ts` 定义非敏感的原始发现池、轻量 shortlist、每来源/类目配额和深挖预算配置，并给出安全默认值。
- [x] 3.2 在 Compass/发现 adapter 与 workflow 中实现可审计的多来源发现记录、稳定 ID 优先去重、保守组合键回退和 `discovery_source_exhausted`。
- [x] 3.3 实现“原始发现 → 基础筛选 → 轻量排序 → 有限深挖”的漏斗，保证 Appium、晓风和 Agent 仅处理预算内候选。
- [x] 3.4 为发现池规模、去重、淘汰理由和深挖分配生成可查看的审计产物与报告摘要。

## 4. 报告、Web 与入口

- [x] 4.1 更新 `report/` 和 manifest，渲染观察报告/正式推荐报告、三轴中文状态、Run/候选门槛矩阵和正式/观察指针。
- [x] 4.2 实现 hover/focus/点击固定/触屏可访问的中文门槛说明，展示实际值、原因码、证据时间、来源和下一步动作。
- [x] 4.3 更新 Operations API 与 `web/src/pages/operations/`，展示资源矩阵、来源降级、`nextRunPlan`、高容量发现漏斗和两个报告入口。
- [x] 4.4 更新 CLI/Skill 的 start、resume、repair、status、explain 参数与输出，显式传递操作意图并显示三轴状态。

## 5. 测试、真实验证与文档

- [x] 5.1 为三轴状态、质量矩阵、身份/风险例外、正式快照边界、资源降级和新 evidence 路径补齐单元与集成测试。
- [x] 5.2 为高容量发现、跨来源去重、来源耗尽、预算隔离和报告审计产物补齐 fixture/离线契约测试。
- [x] 5.3 验证中文状态/hover 的键盘与触屏可访问性、报告指针语义及 `nextRunPlan` 的 CLI/Web 可见性。
- [x] 5.4 执行 `rtk npm run build`、`rtk npm run ui:build`、`rtk npm run test`、`rtk npm run test:competitor-monitor`，并记录结果。
- [x] 5.5 完成至少一次真实 observe smoke：核对 run.json、manifest、evidence refs、来源状态、两个报告入口和无 fixture 补数；不把一次 smoke 代替连续正式日 soak。
- [x] 5.6 更新 `src/features/competitor-monitor/README.md`、`tests/mcp/features/competitor-monitor.md`、Operations Skill、Obsidian Decision Map/Run Log/OpenSpec Change Log 和相关 UI/MCP 离线契约。
