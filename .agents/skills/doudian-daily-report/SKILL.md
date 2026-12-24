---
name: doudian-daily-report
description: >-
  分析本地录制的抖店及电商第三方工具操作关键帧与会话记录，
  或直接从抖店后台/电商罗盘/妙手订单提取每日 7 项核心汇总与逐单利润明细，
  输出 Markdown 日报、Excel 友好 CSV 文件与可交互 HTML 看板。
  当用户要求“分析今天/昨天的抖店操作”、“生成抖店日报”、“去妙手看订单金额和利润”或通过定时任务触发次日汇总时使用。
---

# 抖店每日运营分析与日报生成 Skill

## 项目与数据位置

- **工作区根目录（Windows）**：`d:\Desktop\FMajor\抖店\doudian_master`
- **店铺规则配置**：`d:\Desktop\FMajor\抖店\doudian_master\config\shop-rules.json`（生成日报前必读）
- **输出与存储路径**：
  - 日报 Markdown：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\<YYYY-MM-DD>_日报.md`
  - 可交互 HTML 看板（离线存档/兼容）：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\<YYYY-MM-DD>_日报.html`
  - 逐单明细 CSV（UTF-8 BOM）：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\<YYYY-MM-DD>_订单明细.csv`
  - 商品曝光明细 CSV（UTF-8 BOM）：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\<YYYY-MM-DD>_商品曝光.csv`
  - 每日汇总总表 CSV（UTF-8 BOM）：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\daily_summary.csv`
  - **本地实时工作台消费说明**：本地 React 工作台（`http://127.0.0.1:4180/daily?date=<YYYY-MM-DD>` → 经营日报）已直接实时消费 `daily_summary.csv`、`*_订单明细.csv`、`*_商品曝光.csv` 与 `*_日报.md` 并通过 SSE 自动刷新，日常查看与汇报必附该精确直达 URL。
  - 会话索引：`d:\Desktop\FMajor\抖店\doudian_master\data\monitor\sessions\<YYYY-MM-DD>.json`
  - 关键帧截图：`d:\Desktop\FMajor\抖店\doudian_master\data\monitor\keyframes\<YYYY-MM-DD>\<session_id>\*.png`
  - SQLite 数据库：`d:\Desktop\FMajor\抖店\doudian_master\data\ops_data.db`

## 核心业务规则（先读 `config/shop-rules.json`）

1. **执行时机与未拍单预警（`unpurchased_order_guard` / `operation_day_cutoff`）**：
   - 默认在**次日下午 13:00**（`daily_report_schedule: "13:00"`）自动执行；**如果当前时间已超过 13:00（例如下午 2 点）且昨日日报文件尚未生成，则直接执行生成**，无需等待。
   - **操作记录切日口径（`operation_day_cutoff: "04:00"`）**：由于用户常在半夜操作，**日报中涉及的运营操作记录 / 监控操作轨迹（`monitor-distill`）按凌晨 04:00 切日**——生成某日（如 12月2日）日报时（次日 12月3日 13:00 执行），记录的操作时间范围为 **`该日 04:00` 至 `次日 04:00`（即截止到 12月3日凌晨 04:00）**；抖店/罗盘/妙手的订单与流量数据仍按自然日口径统计。
   - 如果昨日有效订单中存在 `采购成本 == 0`（尚未在 1688/拼多多拍单回填采购成本），**必须在日报顶部与回复中醒目标红预警**，明确列出未拍单数量与订单号，提示“利润尚未最终锁定，待拍完货单后重跑覆写”。
2. **动销 / 福利品与正常商品毛利拆分（`dongxiao_suppliers` / `dongxiao_keywords`）**：
   - 命中 `config/shop-rules.json` 中 `dongxiao_suppliers` 或 `dongxiao_keywords` 的订单，视为**动销/营销推广成本**，**不计入正常商品毛利与利润率**。
   - **订单数必须明确拆出并单独列示**：**动销订单数**（单，按父单计并可附注子单数）与**真实订单数**（单，剔除动销单与取消/退款单后的真实自然有效父单数），同时给出罗盘**成交金额**（元）、**点击率（人数）**（`点击人数 / 曝光人数`）与**点击-成交转化率（人数）**（`成交人数 / 点击人数`），方便直接填入日常打卡/表单。
   - 日报中必须分别展示：
     - **真实订单数 & 动销订单数**（独立成项或醒目标注，不再只合并写“成交 X 单”）
     - **正常商品经营利润**（剔除动销单后的实付、采购、毛利与利润率）
     - **动销/营销支出**（单数、实收、采购、净补贴成本）
     - **全店综合净利**（正常经营毛利 − 动销净补贴 − 未追回采购损失）
3. **体验分异动预警、评价明细、退货理由与飞鸽不满意追踪（`experience_score_drop_alert_threshold` / `daily_quality_audit`）**：
   - 当体验分较前一日下降达到或超过 `experience_score_drop_alert_threshold`（默认 `1.0` 分）时，必须标红告警并拆解影响分项（商品体验 / 物流体验 / 服务体验）。
   - **每日必须精确到具体订单/商品核查以下三项**：
     1. **已售出商品评价**：访问评价管理（`https://fxg.jinritemai.com/ffa/maftersale/comment` -> 评价明细），记录好评/中评/差评总数及最新评价/中差评明细（精确到 `订单ID`、`商品ID`、`商品名称`、`规格`、`评价等级`、`评价内容`、`时间`）。
     2. **退货/退款理由**：访问售后工作台（`https://fxg.jinritemai.com/ffa/merchant-aftersale-workbench/aftersale/list`），提取近期及当日退货/退款单（精确到 `订单编号`、`售后编号`、`商品名称`、`规格`、`售后类型`、`退款金额`、`申请原因`、`申请时间`、`售后状态`），并辅助归类**预期偏差** vs **货源质量翻车**，对照 `watched_products` 追踪。
     3. **飞鸽不满意具体数值**：结合体验分页面「飞鸽人工会话不满意率」与飞鸽店铺数据（`https://im.jinritemai.com/pc_seller_v2/main/data/shopData/index`），列明具体不满意率、**服务问题会话量**、**人工平响/首响时长**及**关联商品/咨询意图**。
4. **利润与退款处理口径**：
   - 默认排除已取消 / 全额退款订单，单独列在「已排除的取消/退款订单」附表中，并备注退款单数。
   - **特别核查已发货退款单**：买家已退款但采购单尚未产生采购退款（产生采购实付净亏损）时，必须在「重点异常」标红提醒追回采购款。
   - **去重原则**：通过本地录屏关键帧分析时，同一天多次打开数据大盘，**以当天最晚一次完整页面的数据为准**，切勿重复累加。
5. **近期新品曝光与店铺曝光 Top 10 追踪（`exposure_tracking`）**：
   - **店铺曝光 Top 10**：从抖音电商罗盘商品列表（`https://compass.jinritemai.com/shop/commodity/product-list`）选择目标「自然日」（或「近1天」），在「全部」Tab 下按「商品曝光人数」降序排列，提取前 10 款商品的当日曝光人数、较前 1 日环比、点击人数/点击率、成交单数与金额。
   - **前几天上的新品曝光（默认近 7 天）**：
     - 优先在罗盘商品列表顶部切换 **`近7天上架`** 快捷 Tab，按「商品曝光人数」降序查看新品当日曝光与环比。
     - **⚠️ 重上架防误判**：若抖店近期存在批量重上架老品（导致「上架时间」全变为同一天），需对照抖店商品管理（`https://fxg.jinritemai.com/ffa/g/list?sov_draft_status=0&sov_goodsType=0`）按「**创建时间降序**」确认近 `new_product_window_days`（默认 7 天）内真正新创建的商品 ID 列表，再匹配其曝光数据；当日无曝光的新品记为 `0` 并标记「零曝光待排查」。
   - **曝光趋势口径（双轨结合）**：
     - **单日环比**：直接取罗盘表格的「较前 1 日环比（`↑ / ↓ XX%`）」，必要时可切「近7天」补充近 7 天累计曝光与较前 7 日环比。
     - **多日趋势曲线**：每日将 `<YYYY-MM-DD>_商品曝光.csv` 通过 `save_report.py` 写入 SQLite `product_daily_exposure` 表；`generate_html_report.py` 会自动读取近 7 天历史记录绘制多日趋势折线（Sparkline），Markdown 日报中列出近 N 日曝光序列（如 `120 → 185 → 402`）与趋势判断（起量中 / 平稳 / 回落 / 零曝光）。

## 标准日报格式（7 项核心指标 + 利润拆分）

| 序号 | 字段 | 数据来源与口径 |
| :---: | :--- | :--- |
| 1 | **日期** | `YYYY-MM-DD` |
| 2 | **体验分** | 抖店后台「商家体验分」（`fxg.jinritemai.com/ffa/eco/experience-score`），注明较前1日变化及分项 |
| 3 | **曝光** | 抖音电商罗盘「商品曝光人数」（`compass.jinritemai.com/shop` 近1天） |
| 4 | **点击** | 抖音电商罗盘「商品点击人数」，附**点击率（人数）**（`点击人数 / 曝光人数`） |
| 5 | **成交** | 电商罗盘成交人数、总成交订单数、**成交金额**与**点击-成交转化率（人数）**（`成交人数 / 点击人数`）；同时明确拆出**真实订单数**与**动销订单数**（及取消/退款单数） |
| 6 | **实付金额** | 妙手订单「利润统计」（`v2-dd-od.chengji-inc.com/bill/order/index`）有效订单「小店实收」合计 |
| 7 | **采购成本** | 妙手订单「利润统计」有效订单「采购实付」合计 |
| — | **利润 / 利润率** | 按 `实付金额 - 采购成本` 计算，区分「正常商品毛利」「动销营销支出」「全店综合净利」，并与妙手勾选「不统计售后单」核对 |

## 执行步骤

### 1. 读取规则并确定目标日期与采集方式
- 先读取 `d:\Desktop\FMajor\抖店\doudian_master\config\shop-rules.json`。
- 默认分析**昨天（完整单日）**，若用户指定“今天”或具体日期则按指定日期处理。
- **方式 A（实时浏览器采集）**：
  - **无头自动化 / 后台定时任务首选（避免 `BROWSER_HUB_WINDOW_REQUIRED`）**：直接运行仓库内 Playwright 无头采集脚本（基于持久化 `data/browser_profile` 与 `.env` 邮箱密码自动登录，无需 Hub 窗口）：
    ```bash
    node d:\Desktop\FMajor\抖店\doudian_master\tools\daily-report\collect_daily_data.mjs --date <YYYY-MM-DD>
    ```
    输出全量结构化 JSON 至 `data/reports/<YYYY-MM-DD>_raw_collected.json`（JSON 中须保留体验分、罗盘、妙手、评价管理、售后工作台、飞鸽等各后台真实 URL，以及重点商品 ID 直达链接与关联主图路径）。
  - **交互式 Hub 窗口采集**：当在 Hub 窗口中运行且用户要求用 `browser` 子代理时，依次访问（若遇 `BROWSER_HUB_WINDOW_REQUIRED`，立即改用上方 `collect_daily_data.mjs`）：
    1. `https://fxg.jinritemai.com/ffa/eco/experience-score`（体验分）
    2. `https://compass.jinritemai.com/shop`（选择目标日期获取全店曝光、点击、成交）
    3. `https://compass.jinritemai.com/shop/commodity/product-list`（商品曝光追踪）：
       - 选择目标「自然日」，在「全部」Tab 按「商品曝光人数」降序，提取 **Top 10 商品**的 ID、名称、当日曝光人数、较前1日环比、点击人数/CTR、成交单数/金额。
       - 切换 **`近7天上架`** Tab 按「商品曝光人数」降序，提取近期新品曝光与环比（若疑似混入批量重上架老品，去 `https://fxg.jinritemai.com/ffa/g/list?sov_draft_status=0&sov_goodsType=0` 按「创建时间降序」核对近 7 天真正新创建的商品 ID）。
    4. 抖店服务市场 → 妙手订单 → `https://v2-dd-od.chengji-inc.com/bill/order/index`（筛选目标日期，分别核对勾选与取消勾选「不统计售后单」的汇总，并翻页提取全部逐笔订单明细）。
- **方式 B（本地录屏离线分析）**：读取 `data/monitor/sessions/<YYYY-MM-DD>.json` 及 `data/monitor/keyframes/<YYYY-MM-DD>/` 下关键帧 PNG 图像提取上述字段。

### 2. 生成 Markdown 日报、CSV、回写 SQLite 与可交互 HTML 看板
1. 写入 `data/reports/<YYYY-MM-DD>_日报.md`，包含：
   - 7 项核心汇总与未拍单/体验分预警
   - 正常商品 vs 动销利润拆分
   - **近期新品曝光量与趋势（近 7 天新上）**（创建/上架日期、当日曝光、较前1日环比、近多日趋势序列与起量判断、点击/成交）
   - **店铺曝光 Top 10 商品与趋势**（排名、商品、当日曝光、较前1日环比、近多日趋势序列、点击/CTR、成交单数）
   - 妙手逐单明细（有效单）与已排除的取消/退款单备查
   - **已售商品评价明细、退货理由（精确到订单/商品）与飞鸽不满意具体数值**（最新评价与中差评、售后申请原因、飞鸽不满意率/服务问题会话数及关联商品）
   - **📌 图文与直达链接硬规范（日报 MD 与采集 JSON 必守）**：
     - **保留各后台真实 URL**：在日报顶部/相关小节及 `*_raw_collected.json` 中显式保留体验分（`https://fxg.jinritemai.com/ffa/eco/experience-score`）、罗盘总览（`https://compass.jinritemai.com/shop`）、罗盘商品列表（`https://compass.jinritemai.com/shop/commodity/product-list`）、妙手利润统计（`https://v2-dd-od.chengji-inc.com/bill/order/index`）、评价管理（`https://fxg.jinritemai.com/ffa/maftersale/comment`）、售后工作台（`https://fxg.jinritemai.com/ffa/merchant-aftersale-workbench/aftersale/list`）与飞鸽数据（`https://im.jinritemai.com/pc_seller_v2/main/data/shopData/index`）完整可点击链接；
     - **重点曝光与成交商品加图加链接**：Top 10 曝光、近 7 天新品及当日成交/中差评/售后涉及的商品，须附 **抖店编辑直达链接**（`https://fxg.jinritemai.com/ffa/g/create?product_id=<id>`）与 **罗盘单品链接**（`https://compass.jinritemai.com/shop/product-detail?product_id=<id>`），并尽量关联 `data/assets/` 下已缓存的商品首图（如 `data/assets/main_images/<product_id>/` 或 `data/assets/products/<product_id>/`，在 MD/JSON 中通过相对路径或 `/api/file?path=assets/...` 引用）。
   - **实战营今日打卡填写模板**（每次自动/手动生成日报必须一并产出，对应实战营「今日打卡」表单全字段，方便直接复制填报）：
     - `今日运营状态`（`正常推进` 或 `遇到卡点，正在解决`）
     - `当前卡点`（基于当日短板、零转化或体验分/售后/定价问题提炼）
     - `今日曝光人数`（人）、`今日点击人数`（人）、`今日商品点击率（人数）`（%）、`今日点击-成交转化率（人数）`（%）、`动销订单数`（单）、`真实订单数`（单）、`成交金额`（元）
     - `复盘笔记·选品`（近7天新品曝光/点击表现、破零款与待淘汰老品）
     - `复盘笔记·运营`（体验分/飞鸽/售后/定价与活动动作）
     - `复盘笔记·数据`（曝光、点击、转化、毛利/净利与 Top10 变化）
     - `明日计划`（2~4 条具体可执行动作）
     - `日报附件`（提示可上传 `<YYYY-MM-DD>_日报.md` 或 `<YYYY-MM-DD>_日报.html`）
2. 写入 `data/reports/<YYYY-MM-DD>_订单明细.csv`（UTF-8 with BOM，Excel 直接打开不乱码）。
3. 写入 `data/reports/<YYYY-MM-DD>_商品曝光.csv`（UTF-8 with BOM），标准列头：
   `榜单类型,商品ID,商品名称,上架/创建日期,当日曝光人数,较前1日环比(%),近7天曝光人数,当日点击人数,点击率(%),成交单数,成交金额(元),近7日曝光序列,趋势判断/备注`
   （`榜单类型` 填 `top10`、`新品` 或 `新品&top10`；若商品同时在 Top 10 与新品中，填 `新品&top10` 或分两行写，脚本会自动合并去重。）
4. 更新或追加 `data/reports/daily_summary.csv`（UTF-8 with BOM，同一日期覆盖更新）。
5. **先回写 SQLite 本地账本**（自动同步导入 `<YYYY-MM-DD>_商品曝光.csv` 到 `product_daily_exposure` 表，供后续趋势计算）：
   ```bash
   python d:\Desktop\FMajor\抖店\doudian_master\tools\daily-report\save_report.py --date <YYYY-MM-DD> --sales <实付金额> --product-cost <采购成本> --total-cost <采购成本> --profit <有效单毛利> --summary "<一句话总结>" --report-path "d:\Desktop\FMajor\抖店\doudian_master\data\reports\<YYYY-MM-DD>_日报.md"
   ```
6. **实时工作台查看与可选离线 HTML 存档**：
   - 本地 React 工作台（`http://127.0.0.1:4180` → 经营日报）已直接实时消费 `daily_summary.csv`、`*_订单明细.csv`、`*_商品曝光.csv` 与 `*_日报.md`，日常查看可直接走工作台。
   - 保留 `generate_html_report.py` 仅作为离线存档/兼容选项（按需生成 `data/reports/<YYYY-MM-DD>_日报.html`）：
   ```bash
   python d:\Desktop\FMajor\抖店\doudian_master\tools\daily-report\generate_html_report.py --date <YYYY-MM-DD>
   ```
7. **同步回写月度销售日报 Excel**（`data/reports/销售日报.xlsx`，自动定位对应日期行并填入体验分、罗盘曝光/点击次数与人数、客单价、妙手实付/动销实收/采购/平台费用及商品卡/其他/非自营成交额，保留原有公式与样式并自动写入公式缓存值）：
   - ⚠️ **关键口径**：`--pay-amt`（P 列实付金额）**必须填全店总实付（包含动销实收 `--dx-amt` 与当日退款 `--refund-amt`）**，严禁填剔除动销/退款后的净值，否则 Excel 公式 `O = P - Q` 与 `M = O - U - V - Y` 会造成双重扣减！
   ```bash
   python d:\Desktop\FMajor\抖店\doudian_master\tools\daily-report\update_sales_excel.py --date <YYYY-MM-DD> --score <体验分> --exp-uv <曝光人数> --exp-pv <曝光次数> --click-uv <点击人数> --click-pv <点击次数> --pay-uv <成交人数> --total-orders <总订单数> --aov <客单价> --pay-amt <全店总实付> --dx-amt <动销实收> --valid-orders <真实有效单数> --refund-amt <退款金额> --cost-amt <采购实付> --platform-fee <平台费用> --card-amt <商品卡成交金额> --other-amt <其他成交金额>
   ```
8. **每日销售日报金额审核（必做）**：
   - 检查 `update_sales_excel.py` 输出的 `EXCEL_AUDIT` 汇总行，确认**未出现 `AUDIT_WARNING`**（即满足 `P >= Q + U`，不存在重复扣减）；
   - 交叉核对三方口径一致性：**罗盘成交金额** ≈ `P`、**妙手有效小店实收** ≈ `P - U`、**Excel 净毛利 `M`** = `O(P-Q) + R(补贴) - U(退款) - V(采购) - W(达人佣金) - X(平台费用) - Y(预估5%佣金)`；
   - 如发现异常负毛利或 `AUDIT_WARNING`，立即核查并修正 `--pay-amt` 后重跑覆写，并在回复中明确给出审核结果（`✅ 金额审核通过` 或异常说明）。

### 3. 回复用户并沉淀到经营日志
- 在对话中直接展示「7 项日汇总表」+「正常商品 vs 动销利润拆分」+「**近期新品曝光与趋势**」+「**店铺曝光 Top 10 与趋势**」+「有效订单逐单明细表」+「**销售日报 Excel 金额审核结果**」+「异常提醒」+「**实战营今日打卡填写内容**」（含全部数字字段与文本复盘字段，直接可复制粘贴）。
- 给出 Markdown 日报、HTML 看板、CSV 文件及各后台/重点商品的可点击链接与关联商品图（工作台 `http://127.0.0.1:4180` 可直接渲染与灯箱放大）。
- 如当日出现重要复盘、货源问题或决策，同步追加到 `obsidian-kb/Journal/<YYYY-MM-DD>.md`。
