## 1. Gate A：工作流与离线领域骨架

- [x] 1.1 在 `src/operations/` 定义 `OperationRun`、`OperationStep`、错误分类、capability权限和 `runOperationWorkflow` 对外契约，并用TypeScript类型测试固定接口。
- [x] 1.2 在 `src/features/competitor-monitor/domain/` 定义候选、观察周期、快照、信号、可比变体、同款群、货源、成本、定价、审核和报告manifest的版本化Schema；商品快照包含 `shareUrlSchemaVersion`、规范化 `shareUrl/shareCode`、采集时间、商品ID交叉校验字段和复制方式。
- [x] 1.3 实现 `WorkflowStore` 接口及每Run目录的原子JSON实现，覆盖临时文件写入、rename、索引、锁、过期锁和旧manifest只读兼容。
- [x] 1.4 实现Run/Step状态机、依赖调度、幂等键、`force`、单次重试、超时、`resume`和partial/failed状态收敛。
- [x] 1.5 实现capability权限注册与`observe`策略门，显式拒绝现有及未来write capability并记录审计原因。
- [x] 1.6 建立版本化非敏感配置Schema，覆盖店铺/类目、候选预算、阈值、标准运费区域、保留期限和运行窗口；将安全占位同步到 `.env.example`。
- [x] 1.7 制作脱敏黄金fixtures，覆盖正常、品牌/IP排除、历史不足、同款不足、无A级货源、成本不确定、Agent失败和partial Run。

## 2. Gate A：确定性规则、Agent边界与HTML报告

- [x] 2.1 实现快照可比性、`Asia/Shanghai` 自然日口径、按本地日期差计算的18～30小时间隔、首次正式快照后5天内至少4个可比快照、正式/辅助快照、断点、gap、区间上下界和趋势置信度纯函数。
- [x] 2.2 实现连续增长、跨店验证、弱店突破、需求验证、硬门槛、晋级、降级、归档和重新激活规则，输出版本化原因码与解释payload；`exhausted` 只能由新证据类型、能力/schema 版本升级或可审计人工修复触发新周期，新短链或普通重新出现不得重置补采计数。
- [x] 2.3 实现严格同款状态、竞争群聚合、A级/B级/C级货源、成本上下界、利润边界、价格可复制性和Top 5词典式排序纯函数。
- [x] 2.4 实现逐SKU价格反推、最多四模板拟合、固定价例外、优惠最坏叠加、自然/投流情景和回退计划纯函数。
- [x] 2.5 定义搜索词、图片/SKU、截图解释和推荐叙事AgentTask Schema，完成证据ID、枚举、数值和链接引用校验器。
- [x] 2.6 实现Agent超时/非法输出单次重试和`unknown`降级，保存提示版本、输入hash、输出和校验记录。
- [x] 2.7 实现确定性HTML渲染器和report manifest，生成Top 5摘要、详情分区、hover/focus解释、点击固定、键盘/触屏交互和URL hash筛选；候选卡、详情和竞争群行均渲染可点击/可复制的抖音 `shareUrl`。
- [x] 2.8 实现每Run、日期正式入口、最新日报和最新完整报告指针，保证补跑及partial/failed不覆盖历史完整报告。
- [x] 2.9 实现报告完整性与敏感信息检查，按 `shareUrlSchemaVersion` 校验分享链接；当前版本只匹配 `https://v.douyin.com/{shareCode}/`、无query/fragment/完整重定向，另校验 Top 5不缺链接、截图、manifest、金额、候选数、警告和credential形态。
- [x] 2.9A 实现历史分享链接可达性状态与 `share_link_expired` 警告渲染；实现显式 `refresh_share_link` 只读补采的成功/失败证据版本、审计事件和历史manifest不可变校验。
- [x] 2.9B 为 `refresh_share_link` 实现 `parentRunId + candidateId + operation` 幂等键，覆盖进行中复用、终态结果复用和重复 Appium 启动禁止。
- [x] 2.9C 在历史 HTML 渲染「刷新分享链接」操作入口与状态展示，调用统一 Operations API；验证不直接启动 Appium且不原地改写历史 HTML。
- [x] 2.9D 为历史 HTML 实现有界定时轮询和终态/超时停止规则；不新增 SSE 通道，保留最后一次服务端事实状态。
- [x] 2.9E 持久化 `stepId` 并验证关闭/重开历史 HTML只影响前端轮询，不取消后台刷新；重开后可恢复状态查询。
- [x] 2.9F 实现运行中刷新 Step 的取消按钮和 `cancel_refresh_share_link` API，覆盖协作式取消、子进程回收、终态拒绝及审计事件。
- [x] 2.9G 实现取消 10 秒 graceful 窗口，超时强制终止 Appium 子进程树并生成 `cancelled_forced` 证据。
- [x] 2.9H 实现取消期间部分剪贴板/重定向/页面片段的隔离落盘、正式快照升级禁止和旧链接保留测试。
- [x] 2.9I 实现隔离证据 30 天原文留存、到期 hash 化清理和审计字段保留。
- [x] 2.9J 将到期清理作为每次日报 Run 开始前的幂等维护 Step，验证失败隔离且不阻塞 observe 主流程。
- [x] 2.9K 为清理维护 Step 增加一次有界重试、`maintenance_partial` 结果和待清理数量审计。
- [x] 2.9L 在确定性 HTML 顶部渲染维护层质量警告，验证 `maintenance_partial` 不改变推荐区和候选结论。
- [x] 2.9M 实现按正式日报日累计的连续 `maintenance_partial` 计数、3日 `maintenance_degraded` 告警和恢复清零审计。
- [x] 2.9N 在 Web 运营控制台和日报顶部展示 `maintenance_degraded`，验证第一阶段不接外部通知且事件契约可扩展。
- [x] 2.9O 为 `maintenance_degraded` 增加 Web“确认已读”及操作者/时间/备注审计，不改变告警状态。
- [x] 2.9P 实现无角色区分的告警确认，记录会话标识/可选显示名/时间/备注，并验证不扩展其他写权限。
- [x] 2.9Q 为告警确认实现 `alertId + browserSessionId` 幂等键，覆盖重复确认更新备注且不产生重复事件。
- [x] 2.9R 实现告警确认与审计事件 365 天留存及到期归档/清理，验证不影响历史报告和正式快照。
- [x] 2.9S 提供归档告警确认的 Web 只读查询，标记 `archived`，拒绝修改/删除/重新触发操作。
- [x] 2.9T 为归档查询增加日期范围、告警类型和 `candidateId` 筛选，验证筛选不改变归档数据。
- [x] 2.9U 为归档查询实现每页 50 条、稳定时间倒序和筛选绑定游标，验证游标不能跨筛选复用。
- [x] 2.9V 实现当前筛选结果的全字段归档导出、导出审计与结果 hash；验证备注/会话信息可导出但凭据/剪贴板原文/302/设备参数不可导出。
- [x] 2.9W 实现带 BOM UTF-8 CSV 导出、固定列顺序、稳定 JSON 字符串列和 Asia/Shanghai 日期格式。
- [x] 2.9X 生成 `competitor-alerts_{from}_{to}_{exportedAt}.csv` 导出文件名，覆盖日期范围、空范围 `all` 和 Asia/Shanghai 时间格式。
- [x] 2.9Y 实现一次性 CSV 下载，不落盘且不提供重新下载；保留导出筛选、请求会话、时间、文件名和结果 hash 审计。
- [x] 2.9Z 实现单次 10,000 条导出上限，验证超限返回 `export_result_limit_exceeded`、匹配总数且不生成部分 CSV。
- [x] 2.10 用黄金fixtures端到端创建Run并生成离线HTML；强制中断后恢复同一Run，完成Gate A验收。

## 3. Tracer 2：电商罗盘真实单候选

- [x] 3.1 完成电商罗盘credential provider与Windows用户级加密存储，确保凭据不进入日志、报告、Agent输入和Git。
- [x] 3.2 实现电商罗盘轻量预检、凭据失效分类、字段/schema校验和停止重试规则。
- [x] 3.3 用登录态浏览器探测并固化一个类目榜单的网络接口、分页、限流、窗口和稳定商品ID，保存脱敏字段清单与原始证据。
- [x] 3.4 实现商品榜近1天/7天/30天、搜索词7天和本店指标的最小Compass adapter，返回结构化结果、来源状态和证据ID。
- [x] 3.5 采集一个真实候选并生成`insufficient_history` partial报告；验证数据源失败时不生成伪增长结论。
- [x] 3.6 启动每天一个正式快照的连续采集，取得至少4个可比快照并验证排名/区间趋势规则。

## 4. Tracer 3：Appium同款竞争群与弱店证据

- [x] 4.1 将现有移动端probe整理为结构化Douyin/Appium adapter，按 `obsidian-kb/Features/competitor-monitor/Research/Douyin Share Link Identity.md` 已验证流程补齐稳定商品ID、规范化 `shareUrl/shareCode`、`provisional / confirmed / exhausted` 店铺身份状态、主图、标题、SKU、价格和销量口径；实现每正式日一次、最多连续3日、同日补跑不重复计数的店铺身份补采和审计升级。
- [x] 4.2 实现长原句、核心属性和放宽属性三层查询与自适应预算，限制每候选去重结果、人工复核数和每日搜索次数。
- [x] 4.3 实现`ComparableVariant`文本/视觉/SKU证据组合与`strict_same / similar / needs_review / excluded`输出。
- [x] 4.4 为一个真实候选建立10～20家独立店铺的竞争群；严格同款不足时如实输出，不以相似款补位。
- [x] 4.5 实现弱店“三项必选 + 两项辅助”候选、人工复核状态和7天复评，保存店铺弱度与商品突破两个状态机。
- [x] 4.6 为优先级前三弱店候选采集四张必需截图及条件截图，绑定实体、hash和missing reason。
- [x] 4.7 人工抽查单候选严格同款和弱店证据，修正fixtures后完成Tracer 3验收。

## 5. Tracer 4：晓风/1688货源、成本与定价

- [x] 5.1 从`xf-ali-find-low-goods`抽取可复用的Edge/profile/插件capability，不复制登录逻辑且不关闭用户系统Edge。
- [x] 5.2 实现结构化Xiaofeng/1688 adapter，提取货源/店铺链接、标题、图片、具体SKU、价格、起订/代发、发货售后和供应商证据。
- [x] 5.3 实现货源A/B/C分级、24小时时效和异常低价30%复核；A级不足时生成独立高相似候补区。
- [x] 5.4 实现默认地址初筛与主A级货源华东/华南/西南三区运费采集，保存各报价、时间、区间、采用值和偏远区策略。
- [x] 5.5 实现平台费、退款/售后和其他成本的数据降级链、样本置信度、上下界与版本化保守配置。
- [x] 5.6 为同一真实候选生成A级或明确B/C货源结论、成本上界、价格可复制性、晓风公式候选和只读营销计划。
- [x] 5.7 验证晓风不可用、无运费、无A级和成本上界不通过时均生成partial/观察结论而非可执行推荐。

## 6. Tracer 5：完整每日只读工作流与CLI接入

- [x] 6.1 在 `src/features/competitor-monitor/workflow.ts` 编排预检、候选、同款、货源、规则、Agent、报告和清理Step，所有Step使用同一Run与Store。
- [x] 6.2 在 `src/operations/index.ts` 注册 `competitor-monitor-daily`，在 `src/cli.ts` 接入 `--workflow` 的start/resume/status/repair/explain参数与结构化结果输出。
- [x] 6.3 新增 `src/features/competitor-monitor/index.ts` 手动工具箱包装并注册到 `src/features/index.ts`，包装只调用统一工作流入口。
- [x] 6.4 扩展到每天最多深挖5个候选，报告最多展示5个可执行推荐，应用人工跟进最多2/5、搜索/截图预算、`Asia/Shanghai` 17:00 后禁止启动新 Step 和不足不补位规则；相似货源不得参与成本或晋级判断。
- [x] 6.5 实现按manifest引用的分层保留和dry-run清理清单，确保不删除仍被报告或审计引用的证据。
- [x] 6.6 运行 `rtk npm run dev -- --workflow=competitor-monitor-daily --mode=observe` 完成一次真实或可控partial端到端Run，并保存runId与报告证据。

## 7. Tracer 5：Web、Skill与人工反馈接入

- [x] 7.1 新增 `src/server/operations-routes.ts`，提供Run创建/恢复/状态/步骤/报告/审核API，并在 `src/server/main.ts` 挂载；SSE只传日志，Store返回事实状态。
- [x] 7.1A 为 Web/Skill/CLI 暴露统一的 `refresh_share_link` 操作入口，要求显式触发、只读能力、幂等审计和新证据版本，不允许改写历史报告。
- [x] 7.2 在Web新增今日运营、同行监控工作流、Run详情和报告历史页面，区分今日最新运行与最新完整报告。
- [x] 7.3 在Web实现`跟进 / 继续观察 / 排除 / 证据不足`审计事件和次日回流规则，禁止反馈绕过硬门槛。
- [x] 7.4 使用`skill-creator`创建并校验 `.agents/skills/competitor-monitor-operations/`，实现start/resume/status/repair/explain的薄脚本与按需references。
- [x] 7.5 更新 `.agents/skills/doudian-master/SKILL.md` 路由到子Skill，并验证新对话能启动同一Run、退出后凭runId恢复并返回报告。

## 8. 测试、离线契约与真实验收

- [x] 8.1 为Store、状态机、幂等、锁、恢复、partial和observe策略拒绝编写单元/集成测试。
- [x] 8.2 为销量区间、快照比较、四类信号、候选状态、同款、弱店、货源、成本、模板和回退规则编写边界fixtures测试。
- [x] 8.3 为Agent非法引用、超时、重试和降级编写契约测试；验证Agent不可用时仍生成报告。
- [x] 8.4 为HTML生成golden/snapshot、无障碍交互、URL hash筛选、资源链接、manifest和敏感信息扫描测试。
- [x] 8.5 为Operations API和Web关键路径编写测试，验证Skill启动的Run可由Web查看与审核。
- [x] 8.6 更新 `tests/mcp/contracts/features-mcp-registry.ts` 和 `tests/mcp/features/competitor-monitor.md`，覆盖CLI/Feature注册、只读边界和手动smoke步骤。
- [x] 8.7 执行 `rtk npm run build`、`rtk npm run ui:build`、`rtk npm run test` 和两个Skill的quick validation并修复全部失败。
- [x] 8.8 使用真实登录态完成单候选只读smoke，确认没有提交表单、修改商品或营销活动；随后完成最多5候选的Gate C报告验收。

## 9. Tracer 6：Codex定时任务与运行保障

- [x] 9.1 仅在Gate A～C、Web/Skill和质量门全部通过后创建本地Codex automation，按 `Asia/Shanghai` 自然日配置每天10:00启动、17:00 后禁止启动新 Step、同日 Run 恢复。
- [x] 9.2 验证错过10:00但17:00前恢复、17:00后恢复、登录失效、设备离线和Edge被占用五种运行场景。
- [ ] 9.3 连续真实运行3天，核对正式快照、Top 5不补位、partial/完整报告指针、通知内容、锁和失败恢复。（需真机/罗盘/Edge 连续 3 日 soak 证据；不得用 fixture 冒充 Gate D）
- [ ] 9.4 若连续运行不稳定则停用automation并记录阻塞证据；不得用手动成功替代Gate D验收。（同上，soak 完成前保持 `COMPETITOR_MONITOR_SCHEDULE_ENABLED` 关闭）

## 10. Feature文档与交付记录

- [x] 10.1 创建或更新 `src/features/competitor-monitor/README.md`，记录入口、只读边界、数据源、产物、配置、失败恢复和真实验证状态。
- [x] 10.2 更新Web/operations、Appium和晓风复用相关AI/人工文档，确保路径与实际模块一致。
- [x] 10.3 更新Obsidian `README`、`Run Log`、`Decision Map` 和 `OpenSpec/Change Log`，链接最终OpenSpec、真实runId、报告和未解决样本校准项。
- [x] 10.4 核对 `.env.example`、`.gitignore` 和提交diff，确认没有token、Cookie、storage-state、`.data`、原始响应或含敏感信息的报告进入Git。
## 3.x Compass 商品卡榜契约修正（2026-07-25）

- [x] 3.3A 根据真实 Edge 页面固定 `/shop/chance/rank-product`、`rank_type=3`、`cate_id` 和 `product_card_hot_v2` 契约，并保留 legacy endpoint 仅用于历史兼容。
- [x] 3.4A 更新浏览器采集监听、查询参数和 `data.card_list` / `shop_info.shop_name` / `value_range` 解析，并添加真实响应形状的单元测试。
