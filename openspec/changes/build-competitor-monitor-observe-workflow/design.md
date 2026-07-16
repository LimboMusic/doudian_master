## 背景 (Context)

当前仓库以 `FeatureModule.run(ctx)` 为单页自动化契约，Web 通过 Express 启动 CLI 子进程并用 SSE 展示日志；服务端活跃任务在内存 `Map` 中，历史只保存有限的 Feature 日志。`src/features/competitor-monitor/parser.ts` 仅能从移动端 XML 解析标题和累计销量下限，尚无稳定商品实体、跨天快照、同款竞争群、货源成本、工作流恢复和日报。

新流程同时依赖三类运行环境：电商罗盘的抖店登录态/网络接口、Appium 的抖音移动端、晓风/1688 的 Edge persistent profile 与插件。一个 `FeatureModule.engine` 无法表达这些跨来源依赖，因此需要在现有 Feature 手动工具箱之上增加运营工作流层，而不是把全部逻辑继续塞进一个页面按钮。

主要使用者是本机运营人员和 Codex Skill。第一阶段固定为 `observe`，允许读取、截图、计算、生成计划和报告，禁止任何平台写操作。

## 目标/非目标 (Goals / Non-Goals)

**Goals:**

- 提供 Web、Skill、CLI 和后续定时任务共用的单一工作流入口与事实源。
- 支持幂等、持久化、断点恢复、错误分类、降级、证据追溯和审计。
- 用真实市场、同款商家和货源证据生成每日最多5个重点候选的自包含HTML报告。
- 将确定性规则、Agent语义判断和人工审批分离，保证任何结论可解释且不可绕过硬门槛。
- 按六个端到端切片交付，每一步都有可查看产物和独立验收。

**Non-Goals:**

- 第一阶段不执行铺货、商品发布/编辑、营销活动、调价和回退。
- 不重写所有现有 Feature，不承诺任意同款的精确日销量。
- 不建设云端多租户、分布式队列或在线学习系统。
- 不让 SQLite、首组晓风倍率或尚未稳定的外部接口阻塞离线骨架和 partial 报告。

## 技术决策 (Decisions)

### 1. 新增工作流层，保留 Feature 手动工具箱

新增 `src/operations/` 作为跨 Feature 的深模块，建议对外仅暴露：

```ts
runOperationWorkflow({
  workflowId,
  trigger,
  mode,
  runId,
  date,
  force,
}): Promise<OperationRunResult>
```

`src/cli.ts` 增加 `--workflow=competitor-monitor-daily` 路由；Web、Skill脚本和定时任务调用同一入口。`src/features/competitor-monitor/index.ts` 可作为手动工具箱兼容包装，但不能成为独立事实源。现有 `FeatureModule` 不做破坏性扩展；需要复用的 Feature 逐步抽取为返回结构化结果的 capability adapter，旧按钮仍调用相同底层能力。

备选方案是把流程实现为一个新 `FeatureModule`。该方案无法自然切换 Chromium、Appium 和 Edge，也会继续把运行状态绑定页面进程，因此拒绝。

### 2. 工作流运行时使用显式状态机和 Step 图

`src/operations/runtime/` 管理 Run、Step、依赖、锁、重试、恢复、策略和产物引用。Run 状态为 `created / preflight / collecting / deciding / agent_pending / rendering / completed / partial / failed / cancelled`。Step必须声明：

- `id`、依赖和幂等键；
- 所需 capability 与只读/写权限；
- 超时、最大尝试和错误分类；
- 输入摘要、输出摘要和产物引用；
- 可否在17:00后安全收尾。

同日默认幂等键为 `workflowId + shopId + reportDate`。`force` 只创建新Run，不覆盖旧Run。每个Step成功后立即原子持久化，`resume`只执行失败、缺失或未完成步骤。

备选方案是继续依赖 Express 内存 `Map` 和自由文本日志；它无法跨进程恢复和可靠审计，因此拒绝。

### 3. 第一阶段使用 Store 接口与原子 JSON，SQLite 非阻塞

定义 `WorkflowStore` 与领域仓储接口，默认实现写入：

```text
.data/competitor-monitor/runs/{runId}/
  run.json
  steps/
  snapshots/
  agent-tasks/
  evidence/
  report/
  logs/
```

写入采用同目录临时文件、fsync/close、原子 rename；Run锁包含 owner、时间和过期策略。索引文件只保存Run摘要与正式报告选择，原始证据由manifest引用。SQLite spike仅在安装、WAL、备份和崩溃恢复均低风险通过时实现 `.data/operations.sqlite`；上层不得依赖具体存储。

备选方案是立即引入 `node:sqlite` 或原生驱动。当前本机 `node:sqlite` 仍输出实验性警告，原生依赖又可能增加Windows构建风险，因此不放在关键路径。

### 4. 领域事实不可变，观察周期与推断可版本化

`src/features/competitor-monitor/domain/` 定义至少以下实体：

- `MarketProduct`、`Shop`、`ComparableVariant`；
- `Snapshot`、`Candidate`、`ObservationCycle`、`SignalEvaluation`；
- `SameProductGroup`、`GroupMember`、`WeakShopReview`；
- `SourceOffer`、`ShippingQuote`、`CostEstimate`、`PricingPlan`；
- `AgentTaskRecord`、`HumanReviewEvent`、`ReportManifest`。

原始快照和人工审核事件只追加，不覆盖。规则结果绑定规则/配置版本和输入证据。候选归档只结束当前 `ObservationCycle`；新信号创建关联的新周期。统计口径或商品版本变化创建断点，不修改旧历史。

### 5. 每个外部来源通过有界 Adapter 接入

`src/features/competitor-monitor/adapters/` 建议拆为：

- `compass/`：凭据预检、榜单、搜索词、本店指标与原始响应；网络接口为主，浏览器用于凭据导入/刷新和降级。
- `douyin-app/`：复用 `src/mobile/` 与现有 probe，负责商品链接、主图、SKU、店铺页和截图。
- `xiaofeng-source/`：复用 `xf-ali-find-low-goods` 的 Edge/profile/插件能力，返回结构化 `SourceOffer` 和证据。

每个Adapter返回结构化结果、数据源状态、schema版本、采集时间、警告和证据ID，不直接决定推荐。来源失败只降低可用结论，不能由另一个来源伪造字段补齐。

### 6. 规则引擎负责可重现判定

`src/features/competitor-monitor/rules/` 使用纯函数计算可比快照、四类信号、硬门槛、候选状态、同款聚合、货源等级、成本、价格和回退计划。所有结果输出原因码、输入、阈值、实际值、置信度和规则版本。

Top 5使用词典式优先级：先满足 `actionable_recommendation`，再依次比较证据可信度、增长、跨店、价格可复制性和利润；不使用可抵消硬风险的黑盒总分。规则 fixtures覆盖边界和失败关闭。

### 7. Agent 只产生受约束注释

`src/features/competitor-monitor/agent/` 将每类语义任务封装成版本化 Schema。输入只包含必要事实和证据ID；输出必须经过JSON Schema、枚举、引用和数值边界校验。Agent不接触 credential，不写原始快照，不决定硬门槛，也不渲染自由HTML。

超时或非法输出只重试一次；之后写入 `unknown` 和缺失原因，确定性报告继续生成。解释视图明确区分事实、规则推断、Agent推断和人工确认。

### 8. 报告是确定性静态产物，Web提供控制与反馈

`src/features/competitor-monitor/report/` 读取规范化事实、规则结果和已校验注释，生成自包含HTML与manifest：

```text
reports/competitor-monitor/{reportDate}/{runId}/index.html
reports/competitor-monitor/{reportDate}/index.html
reports/competitor-monitor/latest.html
```

每Run目录不可覆盖。日期入口指向当天选定正式Run；“今日最新运行”和“最新完整报告”使用不同指针。tooltip只承载短解释，点击展开完整证据。筛选状态写入URL hash，离线打开无需服务端。

Web在 `src/server/operations-routes.ts` 暴露结构化Run/Step/报告/审核API，`web/`增加今日运营、工作流、运行详情、报告历史和审核界面。SSE只负责实时日志，Store才是刷新后的事实源。

### 9. 安全策略与凭据隔离

电商罗盘 credential bundle使用Windows用户级DPAPI加密并存入 `.data/secrets/`；storage-state、Cookie、token、CSRF和请求头不得进入Git、OpenSpec、报告、Agent输入或普通日志。新增非敏感配置项必须登记到 `.env.example`，密钥变量只留占位和用途说明。

Capability adapter声明 `read` 或 `write`。`observe`策略在调度前拒绝所有write capability，并对尝试写入进行审计。晓风需要系统Edge且profile被占用时降级，不关闭用户浏览器。

### 10. 定时任务最后创建

只有离线、罗盘单候选、同款单候选、货源成本单候选和完整只读工作流通过后，才创建Codex automation。任务运行在本地项目环境，每天10:00开始、17:00硬截止；错过10:00但17:00前恢复则启动/续跑，之后不再启动当天采集。任务只返回状态、Top 5数量、警告和报告入口。

## 集成路径 (Integration path)

```text
src/cli.ts --workflow=competitor-monitor-daily
  -> src/operations/index.ts::runOperationWorkflow
    -> src/operations/runtime/{runner,store,policy}
      -> src/features/competitor-monitor/workflow.ts
        -> adapters/compass        -> Playwright/storage-state 或加密 credential bundle
        -> adapters/douyin-app     -> src/mobile/ + Appium
        -> adapters/xiaofeng-source -> Edge persistent + 晓风/1688插件
        -> rules/*                 -> 纯函数与版本化配置
        -> agent/*                 -> 受 Schema 约束的 AgentTask
        -> report/*                -> HTML + report-manifest
```

- `src/server/main.ts` import并挂载 `src/server/operations-routes.ts`；API调用 `runOperationWorkflow`/Store，不解析自由文本日志作为状态真相。
- `.agents/skills/competitor-monitor-operations/scripts/` 调用稳定CLI/API；`.agents/skills/doudian-master/SKILL.md`只增加路由，不复制流程。
- `src/features/index.ts`可注册 `competitor-monitor` 手动包装Feature以兼容现有工具箱；包装Feature import同一工作流入口，不维护第二套状态。
- 登录和配置继续由 `src/utils/config.ts`及来源专用credential provider读取；新增安全占位同步 `.env.example`。

## 风险与权衡 (Risks / Trade-offs)

- [电商罗盘接口、字段或鉴权变化] → 保存schema版本和最小原始证据，先做真实单候选spike，失败关闭对应结论并生成partial。
- [Appium搜索慢且页面不稳定] → 每日限制查询、商家和截图预算，只对高潜候选深挖，低置信进入人工复核。
- [晓风依赖Edge插件与登录态] → 复用现有profile逻辑，先单候选；不可用时保留B/C货源和partial，不接管用户Edge。
- [跨天趋势需要真实墙钟时间] → 首次运行如实显示历史不足；积累4个正式快照期间并行完成其他切片。
- [JSON索引随历史增长变慢] → Store接口隔离并按Run分目录；确有性能证据后迁移SQLite，而不是提前承担原生依赖。
- [规则多且可能互相冲突] → 硬门槛优先、词典式排序、版本化原因码和黄金fixtures；人工跟进不能绕过门槛。
- [报告包含敏感信息] → 只复制脱敏展示资源，完整性检查同时扫描credential形态，原始响应留在gitignored `.data`。
- [单个change任务量大] → 严格按六个tracer bullet逐段验收，任何切片都可停在可用partial状态，不水平铺开未接线模块。

## 迁移计划 (Migration Plan)

1. 建立Schema、Store接口、状态机、策略门和离线fixtures；不接真实平台即可生成完整HTML。
2. 接入电商罗盘一个真实候选并生成可追溯partial，同时开始积累4个正式快照。
3. 为同一候选接入Appium同款群和弱店证据；人工抽查后再扩展。
4. 为同一候选接入晓风/1688、货源分级、三区运费、完整成本与只读定价计划。
5. 扩展到每日最多5候选，接入Web、Skill、恢复、人工反馈和完整质量门。
6. 前五步通过后创建Codex任务，连续真实运行3天；异常则停用任务，保留手动/Skill入口和全部Run证据。

每个阶段均可通过关闭新工作流路由回滚，不修改现有Feature行为。Store schema升级必须向后读取旧manifest；无法迁移时保留旧Run只读，并为新Run使用新版本。

## 开放问题 (Open Questions)

- 电商罗盘稳定网络接口、分页、限流和credential字段需在单候选spike中固化。
- 华东、华南、西南三个实际参考地址和偏远区策略需在非敏感配置中确定。
- 平台费、退款和售后保守默认值需由本店真实结算样本校准。
- 首组晓风 `a/b`、成本带和固定价例外需在取得5～10个真实候选后拟合。
- 晓风是否稳定支持复制/新建模板及保存后回读，留到后续assisted阶段单模板验证；不阻塞observe。
