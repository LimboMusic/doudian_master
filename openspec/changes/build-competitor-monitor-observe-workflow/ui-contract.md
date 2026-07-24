# Competitor Monitor Observe Workflow UI Contract

> 本文件是 `build-competitor-monitor-observe-workflow` 的完整 UI 验收契约。
> `ui-evaluator` Full mode 必须按本文逐条执行，并将结果写入同目录 `ui-feedback.md`。
> 本契约覆盖 Web 操作台、静态报告、Android/Appium 取证和 CLI/自动化验收。

## 0. 执行规则

### 0.1 结果语义

- `PASS`：步骤已执行，且有可复核证据。
- `FAIL`：步骤执行后与契约不符，或出现阻断性错误。
- `PARTIAL`：流程可继续但结果明确受限，例如数据不足、部分 Step 失败或维护降级。
- `NOT_TESTED`：没有执行；不得记为 `PASS`。
- 必测项为 `MUST`，任一 `MUST` 为 `FAIL` 时整体不得判定通过。

### 0.2 数据与权限边界

- 首选真实登录态、真实 API/数据库数据；离线 fixture 只能标记为 `FIXTURE`，不能冒充真实验收。
- observe 阶段只读：禁止上架、发布、编辑商品、改价、改库存、改营销、下单、回滚或任何外部写操作。
- `refresh_share_link` 是显式触发的只读子 Step，只允许刷新分享链接取证，不得修改商品或店铺数据。
- 不得把账号、Cookie、Token、验证码、设备授权信息或未脱敏截图写入报告、日志、fixture 或 `ui-feedback.md`。
- 每次验收必须记录真实的 `runId`、`candidateId`、设备序列号或 fixture 名称；缺少标识时不得宣称真实通过。

### 0.3 时间口径

- 所有 `reportDate`、正式快照日、维护日、调度时间统一使用 `Asia/Shanghai`。
- `reportDate` 是自然日，不是滚动 24 小时窗口。
- 每日 `17:00` 后禁止启动新的 Step；已运行且满足原子性约束的 Step 可以完成，并产出部分结果。
- “18～30 小时”一律按 `Asia/Shanghai` 本地日期差判断，不按 UTC 时间差判断。
- 增长判断窗口为首次正式快照后的 5 天之内；必须至少有 4 个可比较快照，边界值要有测试证据。

### 0.4 数量与相似货源规则

- 每日最多深挖 5 个候选。
- 报告最多展示 5 个可执行推荐；不足时不补位，显示实际数量。
- 报告中的候选货源区块改为“1～3 个候选货源”。
- 相似货源不能参与严格同款聚合、成本判断、利润判断、促销门槛或晋级判断；页面必须明确展示排除原因。

### 0.5 证据要求

- Web：保存关键页面截图、URL/路由、`runId` 和浏览器控制台错误摘要。
- Android：保存设备 serial、`adb` 版本/设备信息、UI hierarchy、关键截图和必要的 logcat 摘要。
- Appium：记录 server URL、device serial、package/activity、capabilities 和命令失败原因。
- 每个失败项必须附现象、复现步骤、预期/实际、证据路径和责任分类：`FE`、`BE`、`Android/Appium`、`Setup/Auth`。

## 1. 前置检查与测试数据

| ID | 必测 | 平台 | 验收步骤 | 预期结果与证据 |
|---|---|---|---|---|
| PF-01 | MUST | Web/CLI | 检查项目依赖、后端服务、浏览器和测试命令可用。 | 记录版本与命令输出；环境不可用时标记 `NOT_TESTED` 并说明原因。 |
| PF-02 | MUST | Web | 以可用登录态打开操作台。 | 未登录时出现明确登录/权限提示；不得把敏感信息写入证据。 |
| PF-03 | MUST | Web/CLI | 选择一个真实候选，记录 `candidateId`、目标范围、`reportDate` 和 `Asia/Shanghai` 当前时间。 | 真实验收数据身份可追溯；不得使用猜测 ID。 |
| PF-04 | MUST | Android/Appium | 执行 `adb version`、`adb devices -l`、`adb -s <serial> get-state`，读取 model、Android version、package 路径和包信息。 | 仅有一个授权且状态为 `device` 的目标设备；证据含 serial、model、OS、package/activity。 |
| PF-05 | MUST | CLI | 准备正常、品牌/IP 风险、历史不足、严格同款不足、无 A 级货源、不确定成本、Agent 失败、partial 的 golden fixture。 | 每个 fixture 有名称和来源；fixture 结果不与真实结果混淆。 |
| PF-06 | MUST | 全部 | 确认测试账号、报告、日志和截图均已脱敏。 | 敏感扫描无命中；发现命中即 `FAIL`。 |

## 2. Web 操作台壳层与导航

| ID | 必测 | 平台 | 验收步骤 | 预期结果与证据 |
|---|---|---|---|---|
| SHELL-01 | MUST | Web | 打开操作台入口并刷新。 | 页面可加载，主导航和当前环境状态可见；无未处理运行时异常。 |
| SHELL-02 | MUST | Web | 进入“今日运营/运行列表”。 | 显示 `reportDate`、本地时区、运行状态、候选数量、报告状态和告警摘要。 |
| SHELL-03 | MUST | Web | 进入“工作流/Step”视图。 | Step 顺序、状态、开始/结束时间、失败原因、重试/恢复能力清晰可见。 |
| SHELL-04 | MUST | Web | 进入 Run 详情。 | 可查看 `runId`、候选、快照、决策、报告路径和审计事件；刷新后状态不丢失。 |
| SHELL-05 | MUST | Web | 进入报告历史。 | 可区分 complete、partial、failed、cancelled、maintenance_degraded；历史项只读。 |
| SHELL-06 | MUST | Web | 在桌面、窄窗口和触控尺寸下浏览关键页面。 | 无横向溢出或关键操作被遮挡；加载、空态、错误态和权限态均有说明。 |
| SHELL-07 | MUST | Web | 检查浏览器控制台与网络请求。 | 无未处理异常；失败请求显示用户可理解的状态，不泄漏 Token、Cookie 或内部凭证。 |

## 3. Run 与 Step 生命周期

| ID | 必测 | 平台 | 验收步骤 | 预期结果与证据 |
|---|---|---|---|---|
| RUN-01 | MUST | Web/CLI/Skill | 分别从 Web、Skill、CLI 触发同一业务动作。 | 三种入口遵守同一 WorkflowStore/事实源；每次实际运行都有可追溯 `runId`。 |
| RUN-02 | MUST | Web/CLI | 在同一 `reportDate` 重复触发默认运行。 | 幂等键生效，不产生重复正式 Run 或重复副作用；UI 显示已有 Run。 |
| RUN-03 | MUST | Web/CLI | 使用 force 触发。 | 创建新的 Run，并明确标注 force 原因；旧 Run 与旧报告保持只读。 |
| RUN-04 | MUST | Web | 在 collecting、agent_pending 或 rendering 状态刷新/重新打开。 | 恢复同一 Run，不重复已完成 Step；状态和日志可继续观察。 |
| RUN-05 | MUST | Web | 覆盖 created、preflight、collecting、deciding、agent_pending、rendering、completed。 | 状态按合法迁移展示，当前 Step 和进度明确，时间统一为 `Asia/Shanghai`。 |
| RUN-06 | MUST | Web/CLI | 注入一个可恢复失败和一个不可恢复失败。 | 可恢复失败一次重试后继续；不可恢复失败为 failed 或 partial，并给出原因及下一步。 |
| RUN-07 | MUST | Web/CLI | 在本地时间 17:00 前后分别触发新 Step。 | 17:00 后新 Step 不启动；已运行原子 Step 可完成；报告显示 partial/延迟原因。 |
| RUN-08 | MUST | Web | 先生成 complete 报告，再生成 partial/failed Run。 | latest/日期索引仍指向最近 complete 报告；partial/failed 不覆盖完整报告。 |
| RUN-09 | MUST | Web | 对同一候选重复执行同一子操作。 | `parentRunId + candidateId + operation` 幂等，不产生重复 Appium 子进程或重复结果。 |
| RUN-10 | MUST | Web | 取消 collecting、refreshing、rendering 中的 Run/Step。 | 取消为 cooperative；等待最多 10 秒后才强制终止子进程；最终状态和审计可见。 |
| RUN-11 | MUST | Web | 关闭页面后重新打开被取消的 Run。 | close/reopen 不等同取消；已取消 Run 不自动恢复，孤立 clipboard 证据不污染正式报告。 |

## 4. 报告展示与可执行性

| ID | 必测 | 平台 | 验收步骤 | 预期结果与证据 |
|---|---|---|---|---|
| REP-01 | MUST | Web | 从 Run 详情打开当前报告，并直接打开历史 HTML。 | 报告路径遵循 `reports/competitor-monitor/{reportDate}/{runId}/index.html`；页面可离线打开且不依赖运行时后端。 |
| REP-02 | MUST | Web | 检查日期索引、latest 和当前 Run 链接。 | 指针只指向已验证的完整报告；路径、`runId`、`reportDate` 一致。 |
| REP-03 | MUST | Web | 查看 Top 推荐区。 | 最多 5 个可执行推荐，不足时不补位；展示实际数量与“1～3 个候选货源”。 |
| REP-04 | MUST | Web | 打开至少一个候选详情。 | 展示商品/店铺/来源链接、截图、快照时间、证据、成本、价格、营销建议和不确定性。 |
| REP-05 | MUST | Web | 检查严格同款聚合与竞争组。 | 只有 strict_same 证据可聚合；同店多商品、弱身份和相似货源分别标识，不能混入结论。 |
| REP-06 | MUST | Web | 检查成本、利润、价格和晋级结论。 | 只有 A 级货源支持完整成本/行动结论；B/C 或缺失成本显示 unknown/insufficient，不得伪造数字。 |
| REP-07 | MUST | Web | 打开缺少或不合规分享链接的候选。 | 显示 `share_link_missing` 或对应校验错误；不得生成虚构可点击链接。 |
| REP-08 | MUST | Web | 打开历史不足、严格同款不足、Agent 失败、维护 partial 的报告。 | 结论区明确显示 insufficient/partial/unknown 及原因；不把限制条件隐藏在脚注。 |
| REP-09 | MUST | Web | 检查 `shareUrl`、复制和打开操作。 | 显示 `shareUrlSchemaVersion`；当前版本只接受规范化 `https://v.douyin.com/{shareCode}/`，拒绝 query、fragment、redirect、clipboard 全文；外链安全属性正确。 |
| REP-10 | MUST | Web/CLI | 扫描 HTML、manifest、日志和静态资源。 | 无 Token、Cookie、手机号、设备授权信息、内部路径或未脱敏原始响应；manifest 完整性校验通过。 |
| REP-11 | MUST | Web | 使用筛选、排序和 URL hash 恢复页面。 | 筛选状态可分享且刷新后保持；筛选不改变事实源或历史报告。 |
| REP-12 | MUST | Web | 用鼠标 hover、键盘 focus、点击 pin、键盘 Tab 和触控操作检查证据说明。 | hover/focus 有同等解释；click-to-pin 可保持；关键控件可键盘/触控使用。 |
| REP-13 | MUST | Web | 关闭颜色感知或观察颜色相近状态。 | 关键结论同时有文字、图标或结构表达，不依赖颜色 alone。 |
| REP-14 | MUST | Web | 检查增长判断边界：首次快照后第 5 天、超过第 5 天、少于 4 个可比较快照。 | 5 天窗口内按规则判断；超过窗口或快照不足显示 insufficient_history，不晋级。 |
| REP-15 | MUST | Web | 检查“相似货源不能参与判断”的说明。 | 页面明确写出相似货源不能参与成本、利润、促销门槛和晋级判断；相似项仍可作为旁证但不进入数值结论。 |

## 5. shareUrl 刷新子流程

| ID | 必测 | 平台 | 验收步骤 | 预期结果与证据 |
|---|---|---|---|---|
| REF-01 | MUST | Web | 在报告中点击单个候选的“刷新分享链接”。 | 这是显式操作；按钮有 loading、禁用和结果提示，不自动批量触发。 |
| REF-02 | MUST | Web/CLI | 观察请求链路。 | 前端只调用 Operations API；服务端调度 Appium；历史 HTML 不直接启动 Appium、不直接改写 HTML。 |
| REF-03 | MUST | Web | 覆盖 created、preflight、collecting、completed、partial、failed、cancelled。 | 子 Step 状态和父 Run 关联清楚，失败可重试但不丢失原始结果。 |
| REF-04 | MUST | Web | 保持页面打开并等待结果。 | 通过 bounded polling/SSE 观察，单次等待不超过 5 分钟；超时显示可恢复状态。 |
| REF-05 | MUST | Web | 刷新页面、关闭页面后重新进入。 | 子 Step 仍可查询；关闭页面不取消；不重复启动相同操作。 |
| REF-06 | MUST | Web/CLI | 并发点击或重复调用同一刷新操作。 | 幂等键阻止重复 Appium 子进程；UI 显示已有进行中的操作。 |
| REF-07 | MUST | Web | 在执行中点击取消。 | 先协作取消，10 秒后才允许强制 kill；记录取消审计与最终状态。 |
| REF-08 | MUST | Web | 让复制文本异常或链接校验失败。 | clipboard 只作为隔离证据；失败不覆盖旧 shareUrl，不污染历史 HTML。 |
| REF-09 | MUST | Web | 刷新成功后重新打开原历史报告和新报告。 | 原历史 HTML 不变；新结果只进入新 Run/新报告或明确的增量事实记录。 |
| REF-10 | MUST | Web | 使用过期 shareUrl 或 30 天清理后的证据。 | UI 显示过期/已清理；不把缺失当成刷新成功。 |

## 6. 维护、告警、审阅、归档与导出

| ID | 必测 | 平台 | 验收步骤 | 预期结果与证据 |
|---|---|---|---|---|
| MAINT-01 | MUST | Web/CLI | 在正式 Run 前执行一次维护清理，并模拟一次失败。 | 维护先于 Run；失败只重试一次；不删除仍被 Run 引用的证据。 |
| MAINT-02 | MUST | Web | 让清理部分失败后生成报告。 | 报告顶部显示 `maintenance_partial` 和影响范围，不伪装为正常完成。 |
| MAINT-03 | MUST | Web | 连续 3 个正式本地日维护失败。 | 状态升级为 `maintenance_degraded`；顶部告警、Run 列表和审计均可见。 |
| ACK-01 | MUST | Web | 审阅者确认告警。 | 确认只改变审阅状态，不改变事实、推荐或历史 HTML；记录 actor/time/reason。 |
| ACK-02 | MUST | Web | 重复确认同一告警。 | 幂等，不产生重复审计或重复通知。 |
| ARC-01 | MUST | Web | 查询归档报告、按日期/状态过滤并翻页。 | 归档只读；过滤和 cursor 分页稳定；不影响 latest 指针。 |
| ARC-02 | MUST | Web | 打开归档报告并执行刷新链接。 | 归档 HTML 不被改写；刷新作为新操作记录，结果不覆盖归档事实。 |
| CSV-01 | MUST | Web | 导出当前筛选后的报告列表。 | 文件名含本地 `reportDate`；固定列顺序；UTF-8 BOM；日期使用 Asia/Shanghai；不落盘敏感字段。 |
| CSV-02 | MUST | Web | 导出超过 10,000 条记录。 | 明确拒绝并提示缩小范围，不截断为假成功。 |
| CSV-03 | MUST | Web | 导出空结果和包含 partial/failed 的结果。 | 空结果有明确提示；状态原样导出，不把 partial/failed 伪装为 complete。 |

## 7. Android 与 Appium 取证流程

> 本节用于真实 Android 设备验收。若当前实现只支持 Web 或没有授权设备，必须逐项标记 `NOT_TESTED`，不能用 Web 截图代替 Android 证据。

| ID | 必测 | 平台 | 验收步骤 | 预期结果与证据 |
|---|---|---|---|---|
| AND-01 | MUST | Android/ADB | 执行 `adb version`、`adb devices -l`、`adb -s <serial> get-state`、`getprop` 和 `pm path <package>`。 | 只有一个明确授权目标；证据含 serial、model、Android version、package/activity。 |
| AND-02 | MUST | Android/ADB | 执行 `uiautomator dump` 并保存 UI hierarchy。 | 能定位搜索入口、商品卡、详情页、店铺身份、分享入口和返回控件。 |
| AND-03 | MUST | Android/ADB | 对搜索结果、商品详情、分享面板和异常态截图。 | 截图含可识别页面状态但不含敏感账号信息；路径与步骤 ID 对应。 |
| AND-04 | MUST | Android/Appium | 使用记录完整的 server URL、serial、package/activity 和 capabilities 启动会话。 | 会话绑定目标设备；无无约束的设备广播或多设备歧义。 |
| AND-05 | MUST | Android/Appium | 搜索候选并进入详情页。 | 搜索词、候选、商品标题/图片/SKU、店铺入口可追溯；失败有截图和 hierarchy。 |
| AND-06 | MUST | Android/Appium | 打开分享面板并读取可用分享文本；执行复制仅用于取证。 | 不发布、不发送、不改商品；读取结果进入隔离证据，并经 `shareUrlSchemaVersion` 校验。 |
| AND-07 | MUST | Android/Appium | 将详情页商品身份与 Compass/1688/来源证据交叉校验。 | 身份状态只能是 confirmed、provisional、weak 或 exhausted；不能凭标题相似直接确认。 |
| AND-08 | MUST | Android/Appium | 覆盖多店铺采集和弱店铺身份。 | 独立店铺、同店重复、弱身份、失败和耗尽状态分别展示；同店重复不增加市场宽度。 |
| AND-09 | MUST | Android/Appium | 验证严格同款竞争组。 | 只有足够身份字段和独立店铺证据才进入 strict_same；相似货源不进入成本或晋级判断。 |
| AND-10 | MUST | Android/Appium | 验证 1～3 个候选货源展示。 | 正好按实际数量展示 1～3 个；少于 3 个不补位；相似货源明确排除。 |
| AND-11 | MUST | Android/Appium | 模拟 Appium 超时、登录失效、元素缺失和单店失败。 | 单店失败可隔离；整体显示 partial/unknown；不会伪造截图、链接或价格。 |
| AND-12 | MUST | Android/Appium | 检查所有操作按钮和返回路径。 | 不出现上架、发布、编辑、改价、库存、营销、下单、回滚等写操作；发现即 `FAIL`。 |
| AND-13 | MUST | Android/Appium | 在 17:00 后触发新的移动取证 Step。 | 新 Step 不启动；在途 Step 可完成且按本地日期差记录时间。 |
| AND-14 | MUST | Android/Appium | 关闭 Appium 会话后重新查询父 Run。 | 证据与子 Step 状态可恢复；不会因 UI 会话断开而把已完成事实标记为成功或丢失。 |

## 8. CLI、自动化和实现验收

| ID | 必测 | 平台 | 验收步骤 | 预期结果与证据 |
|---|---|---|---|---|
| CLI-01 | MUST | CLI | 执行项目定义的构建命令，例如 `rtk npm run build`。 | 构建成功；失败项附完整首个错误和责任分类。 |
| CLI-02 | MUST | CLI | 执行 UI 构建/类型检查命令，例如 `rtk npm run ui:build`、`rtk tsc`。 | UI 构建和类型检查通过；若脚本不存在，记录实际脚本名和原因。 |
| CLI-03 | MUST | CLI | 执行单元/集成测试，例如 `rtk npm run test`、`rtk vitest run` 或项目等价命令。 | Store、状态机、幂等、锁、恢复、partial 和 observe policy 有测试证据。 |
| CLI-04 | MUST | CLI | 按 `.agents/skills/ui-evaluator/SKILL.md` 的 quick/full 约定运行 Skill 自检。 | contract 前缀可路由；`browser:`、`android:`、`appium:`、`pytest:`、`shell:` 项不会被误分类。 |
| CLI-05 | MUST | CLI | 执行 WorkflowStore、状态迁移、过期锁、恢复和旧 manifest 兼容测试。 | 原子写、锁释放、恢复和旧报告只读兼容通过；并发重复提交无重复副作用。 |
| CLI-06 | MUST | CLI | 执行正常、历史不足、严格同款不足、无 A 级来源、成本不确定、Agent 失败和 partial golden 测试。 | 结果状态、原因码、数量上限、推荐不补位和候选货源区间符合本文。 |
| CLI-07 | MUST | CLI | 执行 Agent schema、事实引用、数值/链接禁止臆造、一次重试后 unknown 测试。 | Agent 只产生受约束语义结果；失败不污染事实源或报告。 |
| CLI-08 | MUST | CLI | 执行 HTML golden、a11y、URL hash、资源完整性、shareUrl schema 和敏感信息扫描。 | 静态报告可离线打开、关键交互可用、资源完整、敏感扫描通过。 |
| CLI-09 | MUST | CLI | 执行 Operations API、SSE/log 查询、review ack、archive 和 CSV export 测试。 | API 状态码、幂等、权限、分页、审阅审计和导出边界符合设计。 |
| CLI-10 | MUST | CLI | 执行 MCP registry 或等价手工 smoke test。 | Web、Skill、CLI 使用同一事实源；工具注册、参数 schema 和错误语义一致。 |
| CLI-11 | MUST | CLI/Web/Android | 真实登录态下完成单候选端到端验收，再验证每日最多 5 个候选。 | 单候选证据完整；第 6 个候选被拒绝或排队到下一本地日，不静默补位。 |
| CLI-12 | MUST | CLI | 验证调度窗口 10:00–17:00 Asia/Shanghai，以及 maintenance 先于正式 Run。 | 窗口外策略、17:00 截止和 3 个正式日 maintenance_degraded 测试有可复核输出。 |

## 9. Full mode 输出要求

Full mode 完成后在同目录生成 `ui-feedback.md`，至少包含：

1. 执行环境：日期、`Asia/Shanghai`、浏览器、服务地址、Android serial/model/OS、Appium server/capabilities。
2. 数据身份：真实 `runId`、`candidateId`、`reportDate`，或明确的 fixture 名称。
3. 按本文 ID 的结果表：`PASS`、`FAIL`、`PARTIAL`、`NOT_TESTED`，不得省略必测项。
4. 每个 `FAIL`/`PARTIAL` 的预期、实际、复现步骤、截图/UI hierarchy/logcat/网络或 CLI 证据路径。
5. 报告路径、latest 指针、manifest 校验、shareUrl schema 版本和敏感扫描结果。
6. 按 `FE`、`BE`、`Android/Appium`、`Setup/Auth` 分类的行动项；没有证据的推测必须标记为假设。

## 10. 通过门槛

- 所有 `MUST` 的 Web、CLI 和适用 Android/Appium 项必须为 `PASS`；不适用或环境缺失只能为 `NOT_TESTED`，整体结果不得写成完整通过。
- 至少一次真实单候选端到端 Run 通过，并完成一次每日最多 5 个候选的边界验证。
- 至少验证一次 partial/failed Run 不覆盖 latest complete 报告。
- 至少验证一次 17:00 截止、首次快照后 5 天窗口、4 个可比较快照门槛和 18～30 小时本地日期差。
- 至少验证一次 shareUrl 校验版本、刷新子 Step 幂等、取消和历史 HTML 不可变。
- 至少验证一次相似货源被排除在成本、利润、促销门槛和晋级判断之外。
- 任一安全敏感信息命中、任一 observe 写操作、任一虚构事实/链接/数值，均为整体 `FAIL`。
