## 1. Gate A：工作流与离线领域骨架

- [ ] 1.1 在 `src/operations/` 定义 `OperationRun`、`OperationStep`、错误分类、capability权限和 `runOperationWorkflow` 对外契约，并用TypeScript类型测试固定接口。
- [ ] 1.2 在 `src/features/competitor-monitor/domain/` 定义候选、观察周期、快照、信号、可比变体、同款群、货源、成本、定价、审核和报告manifest的版本化Schema。
- [ ] 1.3 实现 `WorkflowStore` 接口及每Run目录的原子JSON实现，覆盖临时文件写入、rename、索引、锁、过期锁和旧manifest只读兼容。
- [ ] 1.4 实现Run/Step状态机、依赖调度、幂等键、`force`、单次重试、超时、`resume`和partial/failed状态收敛。
- [ ] 1.5 实现capability权限注册与`observe`策略门，显式拒绝现有及未来write capability并记录审计原因。
- [ ] 1.6 建立版本化非敏感配置Schema，覆盖店铺/类目、候选预算、阈值、标准运费区域、保留期限和运行窗口；将安全占位同步到 `.env.example`。
- [ ] 1.7 制作脱敏黄金fixtures，覆盖正常、品牌/IP排除、历史不足、同款不足、无A级货源、成本不确定、Agent失败和partial Run。

## 2. Gate A：确定性规则、Agent边界与HTML报告

- [ ] 2.1 实现快照可比性、18～30小时间隔、正式/辅助快照、断点、gap、区间上下界和趋势置信度纯函数。
- [ ] 2.2 实现连续增长、跨店验证、弱店突破、需求验证、硬门槛、晋级、降级、归档和重新激活规则，输出版本化原因码与解释payload。
- [ ] 2.3 实现严格同款状态、竞争群聚合、A级/B级/C级货源、成本上下界、利润边界、价格可复制性和Top 5词典式排序纯函数。
- [ ] 2.4 实现逐SKU价格反推、最多四模板拟合、固定价例外、优惠最坏叠加、自然/投流情景和回退计划纯函数。
- [ ] 2.5 定义搜索词、图片/SKU、截图解释和推荐叙事AgentTask Schema，完成证据ID、枚举、数值和链接引用校验器。
- [ ] 2.6 实现Agent超时/非法输出单次重试和`unknown`降级，保存提示版本、输入hash、输出和校验记录。
- [ ] 2.7 实现确定性HTML渲染器和report manifest，生成Top 5摘要、详情分区、hover/focus解释、点击固定、键盘/触屏交互和URL hash筛选。
- [ ] 2.8 实现每Run、日期正式入口、最新日报和最新完整报告指针，保证补跑及partial/failed不覆盖历史完整报告。
- [ ] 2.9 实现报告完整性与敏感信息检查，校验链接、截图、manifest、金额、候选数、警告和credential形态。
- [ ] 2.10 用黄金fixtures端到端创建Run并生成离线HTML；强制中断后恢复同一Run，完成Gate A验收。

## 3. Tracer 2：电商罗盘真实单候选

- [ ] 3.1 完成电商罗盘credential provider与Windows用户级加密存储，确保凭据不进入日志、报告、Agent输入和Git。
- [ ] 3.2 实现电商罗盘轻量预检、凭据失效分类、字段/schema校验和停止重试规则。
- [ ] 3.3 用登录态浏览器探测并固化一个类目榜单的网络接口、分页、限流、窗口和稳定商品ID，保存脱敏字段清单与原始证据。
- [ ] 3.4 实现商品榜近1天/7天/30天、搜索词7天和本店指标的最小Compass adapter，返回结构化结果、来源状态和证据ID。
- [ ] 3.5 采集一个真实候选并生成`insufficient_history` partial报告；验证数据源失败时不生成伪增长结论。
- [ ] 3.6 启动每天一个正式快照的连续采集，取得至少4个可比快照并验证排名/区间趋势规则。

## 4. Tracer 3：Appium同款竞争群与弱店证据

- [ ] 4.1 将现有移动端probe整理为结构化Douyin/Appium adapter，补齐稳定商品/店铺ID、链接、主图、标题、SKU、价格和销量口径。
- [ ] 4.2 实现长原句、核心属性和放宽属性三层查询与自适应预算，限制每候选去重结果、人工复核数和每日搜索次数。
- [ ] 4.3 实现`ComparableVariant`文本/视觉/SKU证据组合与`strict_same / similar / needs_review / excluded`输出。
- [ ] 4.4 为一个真实候选建立10～20家独立店铺的竞争群；严格同款不足时如实输出，不以相似款补位。
- [ ] 4.5 实现弱店“三项必选 + 两项辅助”候选、人工复核状态和7天复评，保存店铺弱度与商品突破两个状态机。
- [ ] 4.6 为优先级前三弱店候选采集四张必需截图及条件截图，绑定实体、hash和missing reason。
- [ ] 4.7 人工抽查单候选严格同款和弱店证据，修正fixtures后完成Tracer 3验收。

## 5. Tracer 4：晓风/1688货源、成本与定价

- [ ] 5.1 从`xf-ali-find-low-goods`抽取可复用的Edge/profile/插件capability，不复制登录逻辑且不关闭用户系统Edge。
- [ ] 5.2 实现结构化Xiaofeng/1688 adapter，提取货源/店铺链接、标题、图片、具体SKU、价格、起订/代发、发货售后和供应商证据。
- [ ] 5.3 实现货源A/B/C分级、24小时时效和异常低价30%复核；A级不足时生成独立高相似候补区。
- [ ] 5.4 实现默认地址初筛与主A级货源华东/华南/西南三区运费采集，保存各报价、时间、区间、采用值和偏远区策略。
- [ ] 5.5 实现平台费、退款/售后和其他成本的数据降级链、样本置信度、上下界与版本化保守配置。
- [ ] 5.6 为同一真实候选生成A级或明确B/C货源结论、成本上界、价格可复制性、晓风公式候选和只读营销计划。
- [ ] 5.7 验证晓风不可用、无运费、无A级和成本上界不通过时均生成partial/观察结论而非可执行推荐。

## 6. Tracer 5：完整每日只读工作流与CLI接入

- [ ] 6.1 在 `src/features/competitor-monitor/workflow.ts` 编排预检、候选、同款、货源、规则、Agent、报告和清理Step，所有Step使用同一Run与Store。
- [ ] 6.2 在 `src/operations/index.ts` 注册 `competitor-monitor-daily`，在 `src/cli.ts` 接入 `--workflow` 的start/resume/status/repair/explain参数与结构化结果输出。
- [ ] 6.3 新增 `src/features/competitor-monitor/index.ts` 手动工具箱包装并注册到 `src/features/index.ts`，包装只调用统一工作流入口。
- [ ] 6.4 扩展到每天最多5个深挖候选，应用人工跟进最多2/5、搜索/截图预算、17:00截止和不足不补位规则。
- [ ] 6.5 实现按manifest引用的分层保留和dry-run清理清单，确保不删除仍被报告或审计引用的证据。
- [ ] 6.6 运行 `rtk npm run dev -- --workflow=competitor-monitor-daily --mode=observe` 完成一次真实或可控partial端到端Run，并保存runId与报告证据。

## 7. Tracer 5：Web、Skill与人工反馈接入

- [ ] 7.1 新增 `src/server/operations-routes.ts`，提供Run创建/恢复/状态/步骤/报告/审核API，并在 `src/server/main.ts` 挂载；SSE只传日志，Store返回事实状态。
- [ ] 7.2 在Web新增今日运营、同行监控工作流、Run详情和报告历史页面，区分今日最新运行与最新完整报告。
- [ ] 7.3 在Web实现`跟进 / 继续观察 / 排除 / 证据不足`审计事件和次日回流规则，禁止反馈绕过硬门槛。
- [ ] 7.4 使用`skill-creator`创建并校验 `.agents/skills/competitor-monitor-operations/`，实现start/resume/status/repair/explain的薄脚本与按需references。
- [ ] 7.5 更新 `.agents/skills/doudian-master/SKILL.md` 路由到子Skill，并验证新对话能启动同一Run、退出后凭runId恢复并返回报告。

## 8. 测试、离线契约与真实验收

- [ ] 8.1 为Store、状态机、幂等、锁、恢复、partial和observe策略拒绝编写单元/集成测试。
- [ ] 8.2 为销量区间、快照比较、四类信号、候选状态、同款、弱店、货源、成本、模板和回退规则编写边界fixtures测试。
- [ ] 8.3 为Agent非法引用、超时、重试和降级编写契约测试；验证Agent不可用时仍生成报告。
- [ ] 8.4 为HTML生成golden/snapshot、无障碍交互、URL hash筛选、资源链接、manifest和敏感信息扫描测试。
- [ ] 8.5 为Operations API和Web关键路径编写测试，验证Skill启动的Run可由Web查看与审核。
- [ ] 8.6 更新 `tests/mcp/contracts/features-mcp-registry.ts` 和 `tests/mcp/features/competitor-monitor.md`，覆盖CLI/Feature注册、只读边界和手动smoke步骤。
- [ ] 8.7 执行 `rtk npm run build`、`rtk npm run ui:build`、`rtk npm run test` 和两个Skill的quick validation并修复全部失败。
- [ ] 8.8 使用真实登录态完成单候选只读smoke，确认没有提交表单、修改商品或营销活动；随后完成最多5候选的Gate C报告验收。

## 9. Tracer 6：Codex定时任务与运行保障

- [ ] 9.1 仅在Gate A～C、Web/Skill和质量门全部通过后创建本地Codex automation，配置每天10:00启动、17:00截止和同日Run恢复。
- [ ] 9.2 验证错过10:00但17:00前恢复、17:00后恢复、登录失效、设备离线和Edge被占用五种运行场景。
- [ ] 9.3 连续真实运行3天，核对正式快照、Top 5不补位、partial/完整报告指针、通知内容、锁和失败恢复。
- [ ] 9.4 若连续运行不稳定则停用automation并记录阻塞证据；不得用手动成功替代Gate D验收。

## 10. Feature文档与交付记录

- [ ] 10.1 创建或更新 `src/features/competitor-monitor/README.md`，记录入口、只读边界、数据源、产物、配置、失败恢复和真实验证状态。
- [ ] 10.2 更新Web/operations、Appium和晓风复用相关AI/人工文档，确保路径与实际模块一致。
- [ ] 10.3 更新Obsidian `README`、`Run Log`、`Decision Map` 和 `OpenSpec/Change Log`，链接最终OpenSpec、真实runId、报告和未解决样本校准项。
- [ ] 10.4 核对 `.env.example`、`.gitignore` 和提交diff，确认没有token、Cookie、storage-state、`.data`、原始响应或含敏感信息的报告进入Git。
