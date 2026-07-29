## 为什么 (Why)

当前 competitor monitor 已能完成真实 observe Run，但“流程执行完成”“观察数据可用”“正式推荐可用”仍共用或混杂在少数状态和入口中。最新 live Run 即使字段覆盖率很高，仍因正式历史、严格同款和店铺身份等关键证据不足而不能产生正式推荐；系统需要把这些事实用可审计、中文可解释的质量契约表达出来。

同时，初始市场发现不能被每日 5 个深挖名额限制。系统应支持先从多个榜单、类目和搜索入口发现数百至上千个原始商品，再以可追溯的漏斗逐层筛选，避免将高成本的 Appium 和晓风采集直接施加到整个发现池。

## 变更内容 (What Changes)

- 将每日观察报告和正式推荐报告定义为独立输出，并维护各自的日期和最新入口。
- 为 Run 增加执行、数据质量、推荐资格三组独立状态；页面统一显示中文状态，并以 hover/focus 展示定义、原因、实际值、证据时间和下一步动作。
- 引入 Run 级质量矩阵与候选级正式推荐矩阵；总体覆盖率仅为健康指标，身份、历史、严格同款、货源/完整成本、价格/利润、信号和风险为不可抵消的关键门槛。
- 规范同日 `daily_observe`、`repair_probe`、`new_formal_snapshot` 的入口与快照写入边界；partial/degraded Run 生成受预算和只读边界约束的 `nextRunPlan`。
- 在启动前生成 Compass、Android/Appium、晓风 Edge/profile、登录态和时间窗口的资源矩阵，按来源降级并禁止接管用户会话。
- 将 live 规范化中间产物从 `fixture.json` 改为 `normalized-observation.json`，保持 fixture 与真实 Run 的审计隔离。
- 新增高容量候选发现漏斗：原始发现池上限为 1,000 而非填满目标，单一类目/搜索词/榜单默认最多占 40%，轻量候选为实际发现数的 20%（最多 100），每日深挖最多 5 个；先去重、基础风险/可用性筛选和轻量排序，再将有限深挖预算分配给最有价值候选；不得用大量深挖绕过来源、时间或设备预算。

**可上线标准 (Shippable)**：通过 `competitor-monitor-daily` 的 CLI/Web/Skill 入口运行 observe 模式时，系统生成可离线打开的中文观察报告，准确展示三组状态、门槛矩阵和 `nextRunPlan`；只有候选通过全部正式门槛时才更新正式推荐入口。离线契约、构建、相关测试和至少一次真实登录态 observe smoke 均通过，且真实 Run 未使用 fixture 补数。

## 能力 (Capabilities)

### 新能力 (New Capabilities)

- `competitor-observation-quality-contract`: 双报告输出、三组状态、Run/候选级质量门槛、中文解释和报告入口的统一契约。
- `competitor-discovery-funnel`: 高容量原始候选发现、去重、轻量筛选、分层排序与受预算限制的深挖分配。
- `competitor-run-recovery-plan`: 资源矩阵、来源级降级、同日运行入口分流和 partial/degraded 的 `nextRunPlan`。

### Modified Capabilities

无。仓库主 `openspec/specs/` 当前没有稳定的既有 capability spec；本 change 通过新 capability specs 冻结增量契约。

## 影响 (Impact)

- 代码：`src/features/competitor-monitor/workflow.ts`、`domain/`、`rules/`、`report/`、`config.ts`、Compass/Douyin/Xiaofeng adapters、`src/operations/runtime/`、CLI/Operations API 和 `web/` 运营页面。
- 运行态：`.data/competitor-monitor/runs/` 的 run/manifest/evidence 结构、报告指针和正式快照索引；敏感登录态、cookie、token 继续只保留在 gitignored 路径，不进入报告或 OpenSpec。
- 配置：新增非敏感的发现池、轻量筛选、深挖配额和资源预检预算；保留现有登录态和 observe-only 策略。
- 文档与验证：更新 competitor-monitor README、Operations Skill、MCP/离线测试说明、Obsidian Decision Map/Run Log；验证真实 Run、fixture Run 和高容量发现的去重/预算边界。

## 非目标 (Non-goals)

- 不新增铺货、发布、调价、营销、回退或任何外部写操作。
- 不承诺单一电商罗盘榜单天然提供上千商品；高容量发现只能来自可审计的多类目、分页或搜索入口，并保留来源和去重证据。
- 不把数百/上千发现候选全部送入 Appium、晓风或 Agent 深挖；深挖仍受每日预算和资源预检控制。
- 不将品牌/IP 的非官方在售证据视为对资质、SKU、身份冲突、货源或成本门槛的豁免。
