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

### Requirement: 报告保留可查看的抖音分享短链
系统 SHALL 将每次采集得到的抖音分享短链作为不可变快照证据保存，并在候选卡片、候选详情和同款竞争群商品行中提供可点击与可复制的 `shareUrl`；每个链接必须保存 `shareUrlSchemaVersion`。

#### Scenario: 展示已校验分享链接
- **WHEN** 商品快照包含通过剪贴板新鲜度和商品ID交叉校验的 `shareUrl`
- **THEN** 报告显示「打开抖音商品」链接、可选中的短链文本和复制动作，外部链接使用 `target="_blank"` 与 `rel="noopener noreferrer"`

#### Scenario: 规范化与脱敏
- **WHEN** 分享链接进入快照或报告manifest
- **THEN** 按 `shareUrlSchemaVersion` 校验；当前版本只接受 `https://v.douyin.com/{shareCode}/` 形式，去除query与fragment，禁止保存或渲染完整剪贴板文案、302 `Location`、追踪参数和设备参数；未来格式变化必须通过新版本白名单扩展，不能静默改写旧快照

#### Scenario: 可执行候选缺少链接
- **WHEN** 候选准备进入 `actionable_recommendation` 或 Top 5，但没有有效 `shareUrl`
- **THEN** 候选不得进入 Top 5，降级到观察分区并显示 `share_link_missing`；报告不得用搜索URL、标题或未校验重定向冒充链接

#### Scenario: 历史报告锁定当时链接
- **WHEN** 后续快照采集到同一商品的新分享短链
- **THEN** 新快照保存新 `shareUrl`，但不改写旧快照、旧manifest或已生成的历史报告

#### Scenario: 历史链接被验证为失效
- **WHEN** 对历史快照的 `shareUrl` 进行只读可达性验证并得到过期或不可达结果
- **THEN** 历史报告继续展示原始短链，并显示 `share_link_expired`（含验证时间和原因）的可见警告；系统不得静默替换该链接

#### Scenario: 用户手动刷新历史链接
- **WHEN** 用户显式请求 `refresh_share_link`
- **THEN** 系统在发现该候选的原日报 Run 下创建 `refresh_share_link` 子 Step，通过只读 Douyin/Appium adapter 创建新的证据尝试；成功时写入新的快照/链接版本并供后续报告使用，旧快照、旧manifest和历史HTML保持不变

#### Scenario: 手动刷新失败
- **WHEN** `refresh_share_link` 未能取得通过商品ID交叉校验的新短链
- **THEN** 保留历史报告中的原始链接，记录 `share_link_refresh_failed`、失败原因和审计事件，不得用搜索URL、标题或未校验重定向冒充新链接

#### Scenario: 同一 Run 重复刷新
- **WHEN** 同一父日报 Run 对同一候选重复请求 `refresh_share_link`
- **THEN** 系统按 `parentRunId + candidateId + operation` 幂等键复用进行中的子 Step 或已有终态结果，不得再次启动 Appium

#### Scenario: 历史 HTML 触发刷新
- **WHEN** 用户在历史 HTML 点击「刷新分享链接」
- **THEN** 页面只调用统一 Operations API 并显示子 Step 状态，不直接启动 Appium，也不改写当前 HTML；新链接仅进入后续报告

#### Scenario: 历史 HTML 查询刷新状态
- **WHEN** 刷新子 Step 处于进行中且历史 HTML仍打开
- **THEN** 页面以有界定时轮询读取 Operations API 的服务端事实状态，在成功、失败、超时或页面关闭时停止轮询，不依赖新增 SSE 通道
- **AND** 前 3 次轮询间隔为 2 秒，之后为 5 秒，最长持续 5 分钟；超时显示 `refresh_status_timeout`

#### Scenario: 关闭页面后重新查看刷新结果
- **WHEN** 用户关闭历史 HTML，后台 `refresh_share_link` 子 Step 尚未结束，之后重新打开该报告
- **THEN** 关闭页面只停止浏览器轮询，不取消或暂停子 Step；页面使用持久化 `stepId` 读取最终状态并继续轮询

#### Scenario: 用户取消刷新
- **WHEN** 用户对处于 `queued` 或 `running` 的刷新子 Step 显式请求取消
- **THEN** 系统通过统一 Operations API 发出协作式取消，安全停止 adapter 和其子进程树，记录取消请求与最终 `cancelled` 结果；已进入其他终态的 Step 不可撤销

#### Scenario: 取消无响应
- **WHEN** 协作式取消发出后 10 秒内 adapter 仍无响应
- **THEN** 系统强制终止该子进程树，标记 `cancelled_forced`，记录强制终止原因和回收结果，不得伪装成普通 `cancelled`

#### Scenario: 取消时出现部分剪贴板
- **WHEN** 刷新在取消或强制取消前读到部分剪贴板、重定向或页面片段
- **THEN** 证据只能进入隔离区并绑定该取消 Step，不生成新的 `shareUrl`、不进入正式快照，历史报告继续保留旧链接

#### Scenario: 隔离证据到期清理
- **WHEN** 取消产生的隔离证据原始内容已保留 30 天
- **THEN** 清理原始内容，仅保留 hash、类型、时间、关联 Step 和失败原因，不影响历史报告与正式快照

#### Scenario: 日报开始前清理隔离证据
- **WHEN** 新的正式日报 Run 开始
- **THEN** 协调器先执行一次到期隔离证据清理维护 Step；该 Step 幂等且可审计，清理失败不得阻塞只读观察主流程

#### Scenario: 清理重试后仍失败
- **WHEN** 日报开始前的清理维护 Step 首次失败且一次重试仍失败
- **THEN** 维护层标记 `maintenance_partial`，记录错误和待清理数量，日报仍继续执行 `observe` 主流程

#### Scenario: 展示维护层部分失败
- **WHEN** 日报 Run 的维护层为 `maintenance_partial`
- **THEN** 报告顶部的数据质量/维护警告区显示该状态、错误摘要、待清理数量和审计引用，但不改变候选结论或推荐区

#### Scenario: 连续维护降级升级告警
- **WHEN** `maintenance_partial` 连续出现在 3 个正式日报日
- **THEN** 系统产生一次 `maintenance_degraded` 运营告警但继续生成日报；后续维护恢复成功时清零连续计数并记录恢复事件

#### Scenario: 展示维护降级告警
- **WHEN** 系统产生 `maintenance_degraded`
- **THEN** Web 运营控制台和日报顶部显示该告警；第一阶段不发送企业微信、钉钉或其他外部通知，但保留统一审计事件

#### Scenario: 确认维护告警已读
- **WHEN** 用户在 Web 对 `maintenance_degraded` 执行“确认已读”并提交可选备注
- **THEN** 系统只记录操作者、时间和备注；告警仍保持原状态并继续展示，直到维护恢复规则清零

#### Scenario: 无角色区分的告警确认
- **WHEN** 任意能够打开 Web 页面的访问者提交“确认已读”
- **THEN** 系统接受该确认并记录浏览器会话标识、时间和可选备注，不要求管理员角色，也不因此开放其他写操作

#### Scenario: 重复确认已读
- **WHEN** 同一浏览器会话对同一 `maintenance_degraded` 重复提交“确认已读”
- **THEN** 系统按 `alertId + browserSessionId` 幂等处理，只更新备注和最后确认时间，不产生重复告警事件

#### Scenario: 告警确认到期留存
- **WHEN** 告警确认记录达到 365 天留存期限
- **THEN** 按审计留存策略归档或清理确认记录，不删除日报历史 HTML 或正式快照

#### Scenario: 查询归档确认
- **WHEN** 用户在 Web 查询已归档的告警确认记录
- **THEN** 系统以只读方式返回记录并标记 `archived`，保留原审计引用，不允许修改、删除或重新触发原告警事件

#### Scenario: 筛选归档告警确认
- **WHEN** 用户在 Web 提供日期范围、告警类型或候选 `candidateId` 筛选条件
- **THEN** 系统只读返回匹配的 `archived` 确认记录，并保留每条记录的原审计引用

#### Scenario: 分页读取归档确认
- **WHEN** 匹配的归档确认记录超过 50 条
- **THEN** 系统按 `occurredAt DESC, alertId DESC` 返回每页 50 条，并提供绑定当前筛选条件的只读游标

#### Scenario: 导出归档确认
- **WHEN** 用户对当前日期/告警类型/候选筛选结果请求导出
- **THEN** 系统导出全部归档字段（含原始备注、浏览器会话标识、确认时间和审计引用），记录筛选条件、请求会话、时间和结果 hash；不得导出凭据、完整剪贴板原文、302 `Location` 或设备参数
- **AND** 导出为带 BOM 的 UTF-8 CSV，列顺序固定，嵌套字段使用稳定 JSON 字符串，日期使用 Asia/Shanghai 格式
- **AND** 文件名为 `competitor-alerts_{from}_{to}_{exportedAt}.csv`，日期范围使用 `YYYYMMDD`，导出时间使用 Asia/Shanghai 的 `YYYYMMDD-HHmmss`，空范围使用 `all`
- **AND** 文件仅在本次下载请求中生成并返回，不落盘且不可后续重新下载；审计保留筛选条件、请求会话、导出时间、文件名和结果 hash

#### Scenario: 导出结果超过上限
- **WHEN** 当前筛选匹配超过 10,000 条归档记录
- **THEN** 系统拒绝生成部分 CSV，返回 `export_result_limit_exceeded` 和匹配总数，并提示缩小日期、告警类型或候选筛选范围

### Requirement: 报告解释与筛选可访问
系统 SHALL 为状态、信号、风险、同款、利润、运费和数据质量提供 hover/focus 短解释，点击可固定并展开完整证据；触屏和键盘必须可操作，关键结论不得只依赖颜色。

#### Scenario: 查看规则解释
- **WHEN** 用户 hover、focus或点击一个规则标签
- **THEN** 报告展示规则、阈值、实际值、结论原因、置信度、证据时间和来源，并允许跳到详情证据

#### Scenario: 使用筛选器
- **WHEN** 用户组合状态、角色、信号、风险、完整度、货源可信度或人工反馈筛选
- **THEN** 同维度按OR、跨维度按AND过滤，结果数和URL hash更新，但原始决策与排序不变

### Requirement: 失败报告和完整性检查
系统 MUST 在失败时生成状态页，在partial时生成带缺失说明的完整报告壳，并校验分享链接白名单、截图、manifest、金额、候选数和警告一致。

#### Scenario: 报告资源缺失
- **WHEN** 报告引用不存在的截图、链接记录或manifest实体
- **THEN** 完整性检查失败，Run不得标记为完整成功，并在报告显示缺失原因
