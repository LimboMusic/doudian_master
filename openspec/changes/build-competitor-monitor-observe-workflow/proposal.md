## 为什么 (Why)

电商罗盘能够说明市场上什么商品表现较好，但不能直接回答这些商品是否适合“抱抱玩具屋”、是否存在可复制价格和可信货源。项目现有同行监控只具备移动端销量文本解析 PoC，运行状态又主要依赖进程内 `Map` 和零散 JSON，无法稳定完成跨天观察、失败恢复、证据审计和每日可读报告。

本变更将同行监控作为第一条只读自动化运营工作流，打通真实市场事实、同款竞争群、晓风/1688货源、完整成本、规则与 Agent 注释、HTML 日报、Web 查看和 Skill 调用，同时严格禁止第一阶段产生铺货、营销或调价等外部写操作。

统一时间口径：所有 `reportDate`、正式快照日、维护日和调度时间均使用 `Asia/Shanghai`；`reportDate` 是自然日。每天 17:00 后禁止启动新的 Step，已启动的原子 Step 可以安全收尾并生成 `partial` 报告；18～30 小时的正式快照间隔按本地日期差计算。

## 变更内容 (What Changes)

- 新增统一的 `competitor-monitor-daily` 工作流入口，支持 `start / resume / status / repair / explain`，并以 `workflowId + shopId + reportDate` 保证同日默认幂等。
- 新增可恢复的 Run/Step、策略快照、警告、证据和报告 manifest 持久化；第一阶段允许原子 JSON 实现，SQLite 仅作为非阻塞增强。
- 以电商罗盘为主要市场数据源，Appium 为同款、店铺和截图补充，晓风/1688为货源与成本来源；每个数据源均支持预检、降级和 partial 报告。
- 新增候选池、观察周期、四类信号、硬门槛、晋级、降级、归档和重新激活规则，并禁止用销量区间中点伪造精确销量。
- 为每日最多深挖 5 个候选建立严格同款竞争群、弱店证据、A级/B级/C级货源、三区运费、完整成本和价格可复制性判断；报告最多展示 5 个可执行推荐，不足时不补位。
- 新增受 Schema 约束的 Agent 语义任务；Agent 只处理搜索词、图片/SKU、截图解释和叙事，不能修改确定性事实、数字、阈值或链接。
- 生成自包含 HTML 日报，提供 Top 5 摘要、候选详情、筛选、hover/focus 解释、截图、爆品/店铺/货源链接、成本与营销计划；每个 Run 独立归档。
- Web 新增运营工作流、Run 详情、报告历史和人工复核入口；现有 Feature 页面保留为手动工具箱。
- 新增 `competitor-monitor-operations` 子 Skill，并由现有 `doudian-master` Skill 路由；Web、Skill和后续 Codex 定时任务调用同一工作流事实源。
- 交付按六个 tracer bullet 推进：离线报告 → 罗盘单候选 → 同款单候选 → 货源成本单候选 → 每日只读工作流 → 最后创建定时任务。

**可上线标准 (Shippable)**：通过 `doudian-master`/`competitor-monitor-operations` 或 Web 启动 `competitor-monitor-daily` 的 `observe` 模式，能够创建或恢复同一 Run，在数据源部分失败时仍生成可追溯的 partial/failed 报告，并从 Web 打开报告；`rtk npm run build`、`rtk npm run ui:build`、`rtk npm run test`、Skill 校验和真实登录态单候选只读 smoke test全部通过，代码策略测试证明所有外部写 Feature 均被拒绝。

## 能力 (Capabilities)

### 新能力 (New Capabilities)

- `operation-workflow-runtime`: 可持久化、幂等、可恢复、可降级并受只读策略保护的运营工作流运行时。
- `competitor-market-observation`: 电商罗盘与 Appium 的候选发现、可比快照、趋势信号、候选状态机和数据源降级。
- `same-product-competition-evidence`: 严格同款变体、同款竞争群、弱店判断、截图证据与人工复核。
- `source-cost-pricing`: 晓风/1688货源分级、候补店铺、运费、完整成本、价格可复制性和只读定价/营销计划。
- `bounded-agent-annotations`: 受 Schema、证据引用和权限边界约束的 Agent 语义任务。
- `competitor-daily-report`: 每 Run 独立的自包含 HTML 日报、解释交互、筛选、历史入口和完整性校验。
- `competitor-operations-control`: Web、Skill、人工反馈和最终 Codex 白天定时任务对同一工作流 Run 的控制与查看。

### 修改能力 (Modified Capabilities)

无。当前 `openspec/specs/` 没有需要修改的既有 requirement；现有 Feature 行为通过新增上层能力复用，不在本变更中破坏其既有契约。

## 影响 (Impact)

- 主要新增/修改范围：`src/features/competitor-monitor/`、`src/features/index.ts`、新的工作流/存储/策略/报告模块、`src/server/`、`web/`、`.agents/skills/doudian-master/` 与新的 `.agents/skills/competitor-monitor-operations/`。
- 复用范围：`src/mobile/`、`xf-ali-find-low-goods`、Appium探路脚本、Playwright/Edge persistent profile、现有 SSE 和 Feature 运行历史。
- 运行产物：敏感事实与证据只写入 gitignored 的 `.data/competitor-monitor/`、`.data/secrets/`；脱敏日报写入 `reports/competitor-monitor/`。不得把 token、Cookie、CSRF、storage-state 或明文凭据写入 OpenSpec、日志和报告。
- 登录态：抖店/电商罗盘优先使用加密 credential bundle 和可验证网络接口；Appium 与晓风/1688继续使用各自登录态。定时任务不得接管用户正在使用的系统 Edge。
- 配置：新增类目、店铺、标准运费地址、阈值、预算、保留期限和凭据路径等版本化配置；明文密钥只允许来自 `.env` 或 DPAPI 加密存储，并同步安全的 `.env.example` 占位。
- 文档与验证：新增/变更的 Feature 必须同步对应 README、MCP测试说明和 Feature registry 离线契约。

## 非目标 (Non-goals)

- 第一阶段不自动铺货、发布/修改商品、创建/修改直降或优惠券、调价、回退或执行任何外部写操作。
- 不承诺取得同行精确日销量；数据源只提供区间或排名时保留原口径和置信度。
- 不在第一阶段建设云端多用户部署、分布式队列、复杂权限系统或黑盒在线学习。
- 不要求 SQLite 才能交付；若驱动 spike 成本较高，使用同一 Store 接口下的原子 JSON manifest。
- 不在实现前固定晓风 `a/b` 参数；首组参数由 5～10 个真实候选样本校准。
- 不在 Gate D 前创建必然失败的 Codex 定时任务。
