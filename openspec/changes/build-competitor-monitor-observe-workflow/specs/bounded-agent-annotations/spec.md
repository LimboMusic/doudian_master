## ADDED Requirements

### Requirement: Agent 输出受 Schema 和证据边界约束
系统 MUST 为每类 AgentTask 定义版本化输入/输出 Schema；Agent只能引用输入中提供的证据ID，不得创造商品、店铺、链接、价格、销量或利润数字。

#### Scenario: Agent 创造不存在的事实
- **WHEN** Agent 输出未提供的链接、证据ID或数值
- **THEN** 校验器拒绝输出并记录验证错误，非法结果不得进入规则或报告事实层

### Requirement: 确定性事实与语义推断分离
系统 SHALL 仅让 Agent处理搜索词、图片/SKU语义、截图解释和推荐叙事；硬门槛、状态机、成本、利润、阈值和HTML结构由确定性代码控制。

#### Scenario: Agent 建议绕过硬门槛
- **WHEN** Agent建议推荐存在品牌风险、成本缺失或利润红线失败的候选
- **THEN** 系统保留建议作为被拒绝注释，并以确定性原因码维持排除或观察结论

### Requirement: Agent 失败可降级且可审计
系统 SHALL 保存提示版本、Agent/模型标识、输入hash、输出、校验结果和重试；超时或非法输出最多重试一次，然后标记未知并继续报告。

#### Scenario: Agent 不可用
- **WHEN** Agent超时或连续输出无效结果
- **THEN** 核心采集、规则和报告仍完成，相关语义字段显示未知和缺失原因

