# Agent 项目入口

本仓库是 **Agent-first 抖店无货源运营工作台**，统一沉淀店铺规则、运营日报、操作录屏监控、Obsidian 经营日志与高频自动化 Skill。

## 核心执行规范：长时任务必须下沉 Subagent / 子 Session（严禁主会话硬跑）

- **主会话只做轻量调度**：主会话仅负责**理解需求、拆解方案、派发 Subagent、汇总验收与决策沟通**。**严禁**在主会话内直接连续执行长时、多步骤、多页翻扫或大批量工具调用，避免上下文膨胀、响应变慢或会话卡死。
- **以下长时/重度任务默认必须通过 `invoke_subagent`（子代理 / 子 Session）执行**（能拆并行就并行派发）：
  1. **查竞店 / 盯竞店**：蝉妈妈竞店深查、竞店每日 L1/L2 快照 Diff、真机抖音竞店核价与销量追踪；
  2. **找品 / 选品**：蝉妈妈多页翻扫、电商罗盘个体飙升店/蓝海词挖掘、抖音 App 洗流、跨店复核、1688 批量图搜找源；
  3. **多页巡店与批量运营**：罗盘多页面巡店采集、全店版权/IP 排雷、滞销品排查与清理、新品初次定价多品核价、主图竞品采集对比、批量草稿箱编辑与晓风铺货、多轮脚本调试与长耗时排查等。
- **子代理类型与快速模型选用（用户明确偏好）**：
  - 涉及网页交互/抓取 → 派发 `browser` Subagent（默认 `flash`，极简抓取用 `flash_lite`）；
  - 涉及真机 Appium、本地脚本执行、批量文件处理或长链路排查 → 派发 `self` Subagent（纯只读代码/文档调研用 `research`）；
  - 多条独立子任务（如多方案找品、多家竞店同时查）→ 一次性并行派发多个独立 Subagent，主会话等待回报后统一收口；
  - 模型优先选用各家**快速高性价比档**：
    - 通用 / `browser` Subagent：默认 `flash`（极简任务用 `flash_lite`）；
    - Gemini 系列：`flash` / `flash_lite` 或 `Gemini Helium (Medium/Low)`；
    - Claude 系列：`Haiku`（轻量极速）或 `Sonnet`（常规执行）；
    - GPT / OpenAI 系列：当前可用的快速轻量档（如 `mini` / `nano` / 快速版如 `Luna` 等）。
- **例外（可直接在主会话处理）**：仅需 1～2 步的简单问答、单文件小修改、读取单个配置/日志等轻量操作，无需启动 Subagent。

## 长期记忆：电商经营日志（Obsidian）

- [obsidian-kb/Journal/](obsidian-kb/Journal/README.md) 持续记录用户做电商的完整历程（当日经历、真实困惑、商品/货源踩坑、解决思路与阶段性决策）。
- **每次与用户讨论店铺运营、日报、选品、货源、体验分、竞品或项目方向时**：
  1. 必要时先查阅 `obsidian-kb/Journal/` 了解近期背景与历史决策；
  2. 在对话产生新的困惑、案例、解决点或决策时，主动追加/更新到当日的 `obsidian-kb/Journal/YYYY-MM-DD.md`（遵循 [obsidian-kb/AGENTS.md](obsidian-kb/AGENTS.md) 的 `updated_at` 格式，模板见 `obsidian-kb/_Templates/Journal-Entry.md`），并同步更新 `obsidian-kb/Journal/README.md` 索引。

## 目录结构

```text
doudian_master/
├── config/
│   ├── shop-rules.json          # 店铺经营规则（日报时机、未拍单预警、动销供应商、体验分阈值）
│   └── monitor-config.json      # 本地监控后端配置（监听域名、录屏与存储路径）
├── data/
│   ├── ops_data.db              # SQLite 账本与录屏会话索引
│   ├── reports/                 # 每日日报与看板数据（.md / .json / .csv / 可选离线 .html）
│   └── monitor/                 # 监控采集数据（digests/ 纯文本操作轨迹、events/ keyframes/ recordings/ sessions/）
├── docs/
│   └── learning_materials/      # 多个不同网站的运营学习资料（如 实战派.md、老杨.md 等）
├── tools/
│   ├── daily-report/            # 日报 HTML 看板生成、SQLite 持久化脚本
│   ├── monitor/                 # 本地录屏与 DOM 事件采集后端 + 浏览器插件
│   └── mobile/                  # Android 真机 Appium 自动化工具（独立 TypeScript 模块）
├── workbench/                   # 本地 React 实时运营工作台（端口 4180，npm run workbench 启动，SSE 监听 data/ 自动刷新）
├── obsidian-kb/                 # Obsidian 经营知识库（Journal/ 为核心）
└── .agents/skills/              # 工作区 Skills
```

## 本地实时工作台与 JSON-first 看板输出规范

- **本地 React 实时运营工作台（`workbench/`）**：
  - 监听地址：`http://127.0.0.1:4180`（在工作区根目录执行 `npm run workbench` 启动）。
  - 通过 SSE 实时监听 `data/`（含 `data/reports/`）文件变动并自动刷新界面，支持经营日报、主图优化 3:4 对比网格、新品上架交互式调价试算等模块。
- **JSON-first 看板输出规范**：
  - 运营 Skill（如主图优化、新品定价、每日日报）**优先输出标准化的轻量 JSON**（以及必要的 `.csv` / `.md`），由 React 工作台直接实时渲染与交互试算；
  - **不再每次手写数百行整页静态 `.html`**，仅在用户明确需要单文件离线分享或存档时才额外导出 `.html`（日报的 `generate_html_report.py` 保留作离线存档/兼容选项）。
- **📌 多加图 + 多加链接（全 Skill 通用硬规范）**：
  - **尽量加图**：凡涉及商品、SKU、竞品、主图、违规凭证或巡检结果，JSON 与 Markdown 报告中必须尽量附带商品首图、方案图或真机/后台截图（统一存放在 `data/assets/` 对应子目录，如 `data/assets/main_images/<product_id>/`、`data/assets/competitor/`、`data/assets/audit/`；JSON 中统一用 `/api/file?path=assets/...`（相对 `data/` 目录）或外链 URL 引用，Markdown 中用相对路径或工作台 `/api/file?path=...` 引用，供 React 工作台直接渲染与灯箱放大）。
  - **尽量加链接**：严禁只写商品名、孤立 ID 或平台名，必须附完整可点击 `https://...` URL：
    - **抖店商品直达链接**：至少附抖店编辑页 `https://fxg.jinritemai.com/ffa/g/create?product_id=<id>`，按场景补充罗盘单品 `https://compass.jinritemai.com/shop/product-detail?product_id=<id>`、C端商品页 `https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=<id>`、蝉妈妈 `https://www.chanmama.com/promotionDetail/<id>`；
    - **货源 / 竞品 / 后台链接**：1688 主源与备源（`https://detail.1688.com/offer/<offer_id>.html`）、竞店/竞品页、罗盘/妙手/售后/违规单/晓风后台页均须附完整可点击 URL（Markdown 使用标准 `[名称](url)`，JSON 使用独立 `url` / `source_url` / `backup_source_urls` / `competitor_url` 字段）。
- **🔗 精确直达 URL 规范（Agent 汇报必附）**：
  - 工作台支持完整 URL 路由与精确深链（刷新保持状态、直开对应报告/商品）。以后 Agent 跑完日报、选品、定价、主图、罗盘巡店、滞销清理、版权排雷或同行巡检后，**必须在汇报中给出精确直达该份报告/商品的 `http://127.0.0.1:4180/...` URL**：
    - 每日清单：`http://127.0.0.1:4180/checklist`（可选 `?date=<YYYY-MM-DD>`）
    - 经营日报：`http://127.0.0.1:4180/daily?date=<YYYY-MM-DD>`（例：`/daily?date=2026-12-23`）
    - 选品中心：`http://127.0.0.1:4180/selection?view=batches&batch=<批次目录或文件名>` 或 `/selection?view=competitors&tab=pools|candidates|snapshots`
    - 同行竞争：`http://127.0.0.1:4180/competitor?tab=watched|reports`（`mobile-competitor` 主力品真机同款核价 & 巡检报告）
    - 新品定价：`http://127.0.0.1:4180/pricing?file=<YYYY-MM-DD>_新品上架定价看板.json`（可选 `&product=<product_id>` 自动定位高亮）
    - 主图优化：`http://127.0.0.1:4180/main-image?product=<product_id>`（或 `?file=main_image_optimization_<YYYY-MM-DD>.json`）
    - 运营报告：`http://127.0.0.1:4180/reports?file=<相对reports路径或文件名>`（可选 `&category=<分类名>`）
- **✅ 每日运营清单自动打卡 & Session ID 回写规范**：
  - Agent 完成任意一项每日必做任务后，**必须自动将当前会话的 Conversation ID（环境变量 `$ANTIGRAVITY_CONVERSATION_ID`）回写到每日清单**，便于用户在 `http://127.0.0.1:4180/checklist` 一键跳回本次 Antigravity 会话：
    - 优先调用：`POST http://127.0.0.1:4180/api/checklist/link-session`，JSON Body：`{"taskId": "<id>", "sessionId": "<ANTIGRAVITY_CONVERSATION_ID>", "sessionTitle": "<简短标题>", "done": true}`（若 4180 未启动，则直接更新 `data/daily_checklist.json` 对应日期的 `dailyChecks[YYYY-MM-DD][taskId]`）。
    - `taskId` 对照：`daily-report`（运营日报）、`dongxiao-log`（动销台账）、`selection-launch`（选品/改草稿/定价/上架）、`compass-patrol`（罗盘深度巡店）、`main-image-opt`（主图优化）、`dongxiao-cleanup`（动销率体检与滞销清理）、`competitor-copyright`（真机同行核价与版权排雷）、`monitor-distill`（操作录屏蒸馏）。

## 可用 Skills

- **每日运营日报与利润分析**：[.agents/skills/doudian-daily-report/SKILL.md](.agents/skills/doudian-daily-report/SKILL.md)（生成日报前必读 `config/shop-rules.json`；默认每天 **13:00** 执行，若当前已过 13:00 且昨日日报尚未生成则直接补跑）
- **抖音电商罗盘日常巡店与动销决策**：[.agents/skills/doudian-compass-patrol/SKILL.md](.agents/skills/doudian-compass-patrol/SKILL.md)（融合实战派罗盘 SOP 与本店实测口径：全店近 7/14 天曝光趋势与流量池层级、曝光 Top 5 点击率/转化率对照同行水位及 5%/10% 诊断、单品渠道溯源区分搜索精准流与达人泛流量、商品卡流失去向竞店对标、本店 7/30 天成交搜索词 × 行业词精准动销指令）
- **手机端同行同款巡检**：[.agents/skills/mobile-competitor/SKILL.md](.agents/skills/mobile-competitor/SKILL.md)（按 `config/shop-rules.json` 主力品巡检同款价格带与销量，输出到 `data/reports/competitor/`）
- **每日操作路径蒸馏与媒体清理**：[.agents/skills/monitor-distill/SKILL.md](.agents/skills/monitor-distill/SKILL.md)（将每日截图/录屏+DOM事件转述为 `data/monitor/digests/YYYY-MM-DD_操作轨迹.md` 并清理大文件；后续 Agent 查阅历史操作优先读 `digests/`）
- **抖店草稿箱编辑**：[.agents/skills/doudian-draft-edit/SKILL.md](.agents/skills/doudian-draft-edit/SKILL.md)
- **晓风搬家上货**：[.agents/skills/xiaofeng-uploader/SKILL.md](.agents/skills/xiaofeng-uploader/SKILL.md)
- **抖店版权与 IP 侵权排雷**：[.agents/skills/doudian-copyright-audit/SKILL.md](.agents/skills/doudian-copyright-audit/SKILL.md)（知识产权违规单复核与 1688 溯源、全店在售/草稿箱版权排雷、0 销量高危品白名单批量下架删除，雷区词库见 `references/ip-blacklist.md`）
- **三渠道实战选品（蝉妈妈前10页 × 电商罗盘 × 抖音App）**：[doudian-product-selection](.agents/skills/doudian-product-selection/SKILL.md)（支持蝉妈妈双榜最多翻至前 10 页 + 网页版抖店电商罗盘 + 手机抖音 App 三渠道找品，人群风格校验、跨店复核、真机核价、含邮成本倒推、老杨 ima 两轮复核，输出每款含 10+ 维度理由卡片的五段报告与 HTML 看板）
- **动销率体检与滞销清理**：[doudian-dongxiao-cleanup](.agents/skills/doudian-dongxiao-cleanup/SKILL.md)（基于老杨课程原文 SOP + 本店体验分风控，拉取罗盘 7 天曝光/点击/转化与 30 天订单，按 3 层滞销标准与 7 条白名单红线输出四级清理报告，经用户确认后安全下架/删除死链接，拉升动销率至 30%～40%）
- **每日动销台账与物流签收追踪**：[doudian-dongxiao-log](.agents/skills/doudian-dongxiao-log/SKILL.md)（每日同步飞书/微信动销联系人、抖店订单号、物流状态与签收时间，幂等写入 `data/抱抱玩具屋_动销记录表.xlsx`，沿用第 8 课三色状态规范并自动计算签收后 15 天截止预警，配合 `/schedule` 每日定时巡检）
- **新品上架初次定价全流程**：[.agents/skills/doudian-pricing/SKILL.md](.agents/skills/doudian-pricing/SKILL.md)（v2.1 实战闭环：3 层极简决策模型 + 全口径预估净利率≥15%~20%健康线 + 纯 7 折限时商品券避直降锁价 + 单链接引流/利润 SKU 阶梯 + 1688 采购代发版图搜换源；端到端写入 Excel 核算表并输出标准 JSON 看板供 React 工作台实时调价试算，确认后批量改草稿箱原价并只存草稿）
- **多源数据驱动主图优化**：[.agents/skills/doudian-main-image/SKILL.md](.agents/skills/doudian-main-image/SKILL.md)（整合抖店/罗盘基线、真机抖音商城瀑布流、蝉妈妈商品卡爆款、1688 货源核验与公开电商图库五大来源，输出带精确网址的竞品溯源表、标准 JSON 看板供 React 工作台实时渲染 3:4 同屏对比，以及忠于实物的多版优化主图，沉淀改前基线以便 3~7 天复盘）
- **跨机双向同步（GitHub + Google 云盘）**：[.agents/skills/workspace-sync/SKILL.md](.agents/skills/workspace-sync/SKILL.md)（按固定四步顺序执行：`git pull --rebase --autostash` → 校验 5 个大资产目录联接并从 Google 云盘 `data_backup/` 增量拉取到本地 → 自动 `git commit` & `git push` → 将本地最新 `data/` 增量上传回 Google 云盘 `data_backup/`；支持 Windows/macOS 双端脚本及无挂载盘时降级 `gdrive` CLI）

## 常用操作约定

- **蝉妈妈自动登录（用户已授权）**：后续在浏览器访问蝉妈妈（`www.chanmama.com`）遇到登录页且账号密码已由浏览器自动填充时，**无需再次询问确认**，可直接勾选「我已阅读并同意蝉妈妈用户协议与隐私政策」左侧复选框并点击「登录」按钮；若点击后出现滑块、图形验证码或短信验证，则暂停交由用户手动完成。
