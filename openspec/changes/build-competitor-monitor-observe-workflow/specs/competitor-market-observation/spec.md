## ADDED Requirements

### Requirement: 候选发现与数据源预检
系统 SHALL 以电商罗盘为主要市场事实源，以 Appium 为补充，并在采集前验证凭据、店铺/类目可见性、设备和字段契约。

#### Scenario: 电商罗盘凭据失效
- **WHEN** 轻量预检返回 401、403、登录页或业务鉴权失败
- **THEN** 系统停止该来源请求、标记 `credential_expired`、禁止无限重试并生成带修复说明的 partial 报告

### Requirement: 可比正式快照
系统 MUST 每数据源每天只选择一个正式快照参与趋势；所有 `reportDate` 和正式快照日使用 `Asia/Shanghai` 自然日，相邻快照只有按本地日期差计算处于 18～30 小时且统计口径、窗口和 schema 一致时才可比较。

#### Scenario: 同日补跑
- **WHEN** 同一来源在同一天产生多个成功快照
- **THEN** 系统只将选定正式快照用于趋势，其他快照标记辅助并保留证据

#### Scenario: 累计销量回退或口径变化
- **WHEN** 累计销量回退、商品重上架、SKU版本、统计窗口或 schema 发生变化
- **THEN** 系统建立断点并重置基线，不计算虚假的负增长

### Requirement: provisional 店铺身份有界补采
系统 SHALL 对无法取得稳定 `shopId` 的商品保留 `provisional` 身份，每个正式报告日最多补采一次，连续最多3个正式报告日。

#### Scenario: 同日重试不重复计数
- **WHEN** 同一 `reportDate` 发生 resume、force 补跑或辅助快照
- **THEN** 系统复用当日已记录的店铺身份尝试，不增加正式补采天数，也不产生无界重试

#### Scenario: 三个正式日仍未解决
- **WHEN** 公开结构化详情主路径和店铺分享链降级路径连续3个正式报告日都未取得稳定 `shopId`
- **THEN** 系统将店铺身份标记为 `exhausted`，商品退出深挖名额但保留全部快照、分享链接和尝试历史，且仍不得参与跨店计数、店铺去重、弱店突破或严格同款竞争群

#### Scenario: 补采期间确认身份
- **WHEN** 任一正式补采成功得到稳定 `shopId`
- **THEN** 系统立即以可审计事件将身份升级为 `confirmed`并停止后续补采，不改写先前的 `provisional` 快照

#### Scenario: exhausted 只在有新证据时重新激活
- **WHEN** `exhausted` 商品出现新的店铺身份证据类型、采集能力/schema 版本升级，或收到审计的人工修复请求
- **THEN** 系统创建关联新补采周期并重置3日计数；仅新短链、候选重新出现或普通日常补跑不得单独触发重激活

### Requirement: 趋势不伪精确
系统 MUST 保存同行销量区间上下界，不得使用区间中点冒充真实销量；增长判断在首次正式快照后的 5 天内进行，至少需要 4 个可比快照。

#### Scenario: 区间和排名证据
- **WHEN** 成交区间整体上移
- **THEN** 系统记录强增长证据；若仅排名明显改善而区间未变，则记录中等增长证据

#### Scenario: 历史不足
- **WHEN** 候选不足4个可比快照
- **THEN** 系统输出 `insufficient_history`，不得据单日累计销量生成连续增长结论

### Requirement: 候选状态机
系统 SHALL 以连续增长、跨店验证、弱店突破和需求验证四类独立信号驱动候选状态，并执行硬风险、晋级、降级、归档和重新激活规则。

#### Scenario: 晋级可执行推荐
- **WHEN** 候选在首次正式快照后的 5 天内具备至少 4 个可比快照、至少两个信号且包含连续增长或跨店验证、可信严格同款群、至少一个A级货源、完整成本与可复制价格，并且没有高风险或关键缺失；严格同款群至少满足 3 家独立店铺形成市场广度或 2 家独立店铺同步增长
- **THEN** 系统将其标记为 `actionable_recommendation`，但在第一阶段不触发外部写操作

#### Scenario: 归档与重新激活
- **WHEN** 候选观察满7天后连续3个正式快照不足两个有效信号，或满30天仍未晋级
- **THEN** 系统归档当前观察周期但保留全部历史，并允许新增长信号开启关联的新周期
### Requirement: 商品卡榜使用已验证 Compass 契约

系统 MUST 使用 `/shop/chance/rank-product`、`rank_type=3`、配置的 `cate_id` 和 `product_card_hot_v2` endpoint 采集商品卡榜。只有 `code=0` 且存在可解析的 `data.card_list` 时响应才可用；缺失或不兼容时 MUST 降级，不能伪造候选。

#### Scenario: 商品卡榜响应可解析

- **WHEN** 登录浏览器收到 `product_card_hot_v2` 的 `code=0` 响应
- **THEN** 从 `product_info`、`shop_info.shop_name` 和 `value_range` 提取商品、店铺与区间字段

#### Scenario: 旧 endpoint 返回 11001

- **WHEN** `market_hot_sale` 返回 `11001`
- **THEN** 不得据此判定当前浏览器登录态失效；应继续等待已验证 endpoint，未捕获时将来源标记为降级
