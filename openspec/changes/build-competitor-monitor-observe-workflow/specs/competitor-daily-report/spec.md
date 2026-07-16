## ADDED Requirements

### Requirement: 每个 Run 生成独立且可离线打开的报告
系统 SHALL 将报告写入 `reports/competitor-monitor/{reportDate}/{runId}/index.html`，使用相对资源路径，并维护日期正式入口、最新日报和最新完整报告指针。

#### Scenario: 同日补跑
- **WHEN** 同一天存在多个 Run
- **THEN** 每个 Run 保留独立报告，补跑不覆盖历史，日期入口指向选定正式报告

#### Scenario: partial 不覆盖完整报告
- **WHEN** 最新运行是 `partial` 或 `failed`，此前存在完整报告
- **THEN** 今日最新运行入口显示该状态，但最新完整报告入口仍指向最近完整报告

### Requirement: Top 5 与候选详情信息架构
系统 SHALL 只从 `actionable_recommendation` 产生最多5个摘要卡，不足时不补位，并按证据可信度、增长、跨店、价格可复制性和利润依次排序。

#### Scenario: 高分但未通过硬门槛
- **WHEN** 候选总分较高但存在关键缺失或硬风险
- **THEN** 候选不得进入Top 5，并在观察或排除分区展示原因

### Requirement: 报告解释与筛选可访问
系统 SHALL 为状态、信号、风险、同款、利润、运费和数据质量提供 hover/focus 短解释，点击可固定并展开完整证据；触屏和键盘必须可操作，关键结论不得只依赖颜色。

#### Scenario: 查看规则解释
- **WHEN** 用户 hover、focus或点击一个规则标签
- **THEN** 报告展示规则、阈值、实际值、结论原因、置信度、证据时间和来源，并允许跳到详情证据

#### Scenario: 使用筛选器
- **WHEN** 用户组合状态、角色、信号、风险、完整度、货源可信度或人工反馈筛选
- **THEN** 同维度按OR、跨维度按AND过滤，结果数和URL hash更新，但原始决策与排序不变

### Requirement: 失败报告和完整性检查
系统 MUST 在失败时生成状态页，在partial时生成带缺失说明的完整报告壳，并校验链接、截图、manifest、金额、候选数和警告一致。

#### Scenario: 报告资源缺失
- **WHEN** 报告引用不存在的截图、链接记录或manifest实体
- **THEN** 完整性检查失败，Run不得标记为完整成功，并在报告显示缺失原因

