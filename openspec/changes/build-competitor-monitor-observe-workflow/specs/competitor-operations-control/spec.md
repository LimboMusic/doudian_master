## ADDED Requirements

### Requirement: Web 与 Skill 控制同一工作流事实
Web、`doudian-master` 和 `competitor-monitor-operations` Skill SHALL 调用同一工作流入口和Store，不得各自维护独立流程状态。

#### Scenario: Skill启动后Web查看
- **WHEN** 用户通过Skill启动日报并随后打开Web运行详情
- **THEN** Web显示同一Run ID、Step、警告、证据和报告入口

### Requirement: 人工反馈可审计并受硬门槛限制
系统 SHALL 在Web保存 `跟进 / 继续观察 / 排除 / 证据不足` 事件、审核人、时间、原因和有效期，历史不可覆盖；反馈只能调整优先级，不能绕过硬门槛。

#### Scenario: 跟进影响次日深挖
- **WHEN** 候选被标记跟进且仍在7天有效期
- **THEN** 次日提高其优先级，但最多占5个深挖名额中的2个，且仍须通过品牌、成本和利润门槛

#### Scenario: 证据不足补采
- **WHEN** 候选被标记证据不足
- **THEN** 系统最多连续3天优先补采缺失证据，不扣除潜力分且不直接晋级

### Requirement: 白天定时任务在交付门后启用
系统 SHALL 仅在前置端到端Gate通过后创建Codex定时任务；所有调度时间使用 `Asia/Shanghai`，任务按自然日每天10:00启动，17:00 后禁止启动新的 Step，已启动的原子 Step 可以安全收尾并生成 `partial` 报告，并在本地项目环境运行。

#### Scenario: 17点前恢复环境
- **WHEN** 10:00错过执行但本地环境在17:00前恢复
- **THEN** 任务启动或续跑当天Run，并在截止前按规则完成或生成partial报告

#### Scenario: 17点后恢复环境
- **WHEN** 本地环境在17:00后才恢复
- **THEN** 系统不再启动当天采集，记录missed/partial并等待次日

### Requirement: 定时任务不得接管用户浏览器
定时任务 MUST 使用安全的独立持久化profile或降级，不得关闭、接管或破坏用户正在使用的系统Edge。

#### Scenario: 系统Edge被占用
- **WHEN** 晓风步骤只能使用正在被用户占用的系统Edge profile
- **THEN** 该步骤降级并生成partial报告，不强制关闭Edge
