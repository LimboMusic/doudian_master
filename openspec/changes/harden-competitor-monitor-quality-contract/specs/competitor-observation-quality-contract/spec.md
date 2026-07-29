## ADDED Requirements

### Requirement: 双报告输出与三轴状态
系统 SHALL 为每个 observe Run 保存 `executionStatus`、`qualityStatus` 和 `recommendationStatus`，并将观察报告与正式推荐报告作为独立输出维护。

#### Scenario: 流程完成但仍在积累历史
- **WHEN** Run 所有必需 Step 已完成，但任一候选的正式历史不足
- **THEN** 系统将执行状态显示为“已完成”、推荐资格显示为“历史积累中”，且不得更新正式推荐入口

#### Scenario: 观察报告不覆盖正式推荐入口
- **WHEN** 当天生成 partial、degraded 或无 Top 5 的观察报告
- **THEN** `latestDailyPath` 指向该观察报告，`latestCompletePath` 保持指向最近的正式推荐报告

### Requirement: Run 与候选级质量门槛
系统 SHALL 分别评估 Run 级质量门槛与候选级正式推荐门槛；总体字段覆盖率 MUST 不得抵消身份、历史、严格同款、货源、完整成本、价格/利润、信号或风险失败。

#### Scenario: 高覆盖率但关键门槛失败
- **WHEN** 候选总体字段覆盖率达到 95% 以上，但严格同款群或完整成本未通过
- **THEN** 报告显示覆盖率健康和对应关键门槛失败，候选不得进入正式推荐

### Requirement: 中文可访问的门槛解释
系统 SHALL 在 HTML 和 Web 中以中文展示三轴状态和每项门槛，并为 hover、focus、点击固定和触屏交互提供同一解释内容。

#### Scenario: 查看失败门槛
- **WHEN** 用户 hover、focus 或点击失败门槛
- **THEN** 页面展示中文定义、实际值、原因码、证据时间、来源和下一步动作，且不只依赖颜色表达失败

### Requirement: 风险与身份门槛
系统 MUST 将高资质风险、严重商品身份/SKU/版本冲突及未关闭高风险阻断正式推荐。品牌/IP 不得自动阻断：存在已验证的非官方旗舰店在售商品详情证据时，系统 SHALL 仅解除品牌/IP 的自动否决。

#### Scenario: 非官方旗舰店在售的品牌/IP 例外
- **WHEN** 商品详情证据绑定稳定商品身份、店铺信息、采集时间，并显示非官方旗舰店在售
- **THEN** 系统解除品牌/IP 自动否决，但继续评估资质、身份、SKU、货源、成本和其他门槛
