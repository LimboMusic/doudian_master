---
name: doudian-dongxiao-log
description: 抖店（抱抱玩具屋）每日动销台账登记、飞书/微信联系人对账与物流签收追踪助手。端到端采集当日飞书私聊动销记录与抖店商家后台订单/物流签收状态，幂等写入 `data/抱抱玩具屋_动销记录表.xlsx`（保留第8课三色高亮规范并自动计算签收后15天截止预警），支持每日 `/schedule` 定时提醒与手动补录微信动销单。当用户说「更新动销表」「记一下今天动销」「查动销签收」「动销台账」「看看哪些动销单到了」「补录动销」或定时提醒触发时使用。
---

# 抖店每日动销台账与物流签收追踪（doudian-dongxiao-log）

## 核心目标

系统化维护 `data/抱抱玩具屋_动销记录表.xlsx`，每天完成两件事：
1. **登记新单**：记录当日动销订单的下单时间、渠道（飞书/微信）、联系人名称、完整抖店订单号、商品规格、实付金额、互拍差价/结算备注；
2. **巡检签收与预警**：持续追踪所有未闭环动销单的物流状态与签收时间，自动标注「已签收待跟进」与「签收后 15 天截止日/剩余天数」，防止遗漏或超期。

> **合规边界**：本 Skill 仅用于订单台账管理、联系人对账、物流签收与进度追踪；不协助抓取他人买家秀图片或代写虚假好评文案。

---

## 台账文件与脚本

- **主 Excel 台账**：`d:\Desktop\FMajor\抖店\doudian_master\data\抱抱玩具屋_动销记录表.xlsx`
  - Sheet 1 `动销记录表`：12 列（`下单时间`、`渠道`、`联系人名称`、`抖店订单号`、`商品与规格`、`实付金额`、`物流状态`、`物流签收时间`、`15天截止日`、`剩余天数`、`跟进状态`、`结算与备注`）
  - Sheet 2 `填写说明与SOP`：三色状态说明与操作步骤
- **确定性采集脚本（不依赖内置浏览器）**：`tools/dongxiao-log/collect_dongxiao_data.mjs`
  - 使用本地 Playwright 独立 Edge 配置目录 `data/browser_profile`（与日报脚本复用，默认 `headless: true`，**不依赖内置浏览器、不抢占日常 Edge、定时任务后台运行不卡死**）；
  - 抖店登录态已持久化，若掉线会自动读取 `.env` 中 `DOUDIAN_LOGIN_EMAIL` / `DOUDIAN_LOGIN_PASSWORD` 登录；
  - 飞书首次使用只需运行一次 `node tools/dongxiao-log/collect_dongxiao_data.mjs --login-feishu` 在弹出窗口扫码保存登录态，之后全程无头自动采集。
- **确定性写入脚本**：`tools/dongxiao-log/update_dongxiao_sheet.py`
  - **Python 解释器**（必须使用安装了 `openpyxl` 的 Python 3.11/3.13）：
    `C:\Users\Administrator\AppData\Local\Programs\Python\Python311\python.exe`

---

## 执行流程（每日标准 SOP）

### Step 1：读取当前未闭环订单清单
先运行摘要命令，获取目前台账中尚未「已完成」或「已关闭」的订单号列表：
```powershell
& "C:\Users\Administrator\AppData\Local\Programs\Python\Python311\python.exe" "d:\Desktop\FMajor\抖店\doudian_master\tools\dongxiao-log\update_dongxiao_sheet.py" --summary
```

### Step 2：本地 Playwright 无头双端采集（飞书 + 抖店商家后台，不依赖内置浏览器）
直接通过命令运行 `tools/dongxiao-log/collect_dongxiao_data.mjs`（将 Step 1 返回的 `unclosed_order_ids` 逗号拼接传入 `--tracked-ids`）：
```powershell
node "d:\Desktop\FMajor\抖店\doudian_master\tools\dongxiao-log\collect_dongxiao_data.mjs" --date YYYY-MM-DD --tracked-ids "<unclosed_order_ids>" --out "<Artifact Directory>\scratch\dongxiao_collected_YYYY-MM-DD.json"
```
脚本会自动完成：
1. **飞书网页版（`https://fqacf6r7ojb.feishu.cn/next/messenger/`）**：
   - 自动扫描当日有消息往来（显示 `HH:MM`）的私聊会话，抓取联系人名称、近期聊天文本与 19 位抖店订单号；
   - 若返回 `feishu.loggedIn = false`，脚本不会中断，会继续完成抖店采集并在结果中提示用户运行一次 `node tools/dongxiao-log/collect_dongxiao_data.mjs --login-feishu` 扫码保存登录态。
2. **抖店商家后台（`https://fxg.jinritemai.com` · 抱抱玩具屋）**：
   - 进入「订单管理」拉取 **今日全部新订单**；
   - 逐单打开 `订单详情` 刷新今日新单 + Step 1 所有 **历史未闭环订单** 的最新物流节点、运单号、是否已签收及签收日期；
   - 若检测到「已签收」订单，自动核查「评价管理 → 评价明细」（`https://fxg.jinritemai.com/ffa/maftersale/comment`）确认是否已闭环。
3. **交叉匹配规则**：
   - 飞书已匹配到的订单：`channel = "飞书"`，填入飞书联系人名称与结算备注；
   - 抖店今日有、但飞书未匹配到（且通过 `config/shop-rules.json` 中 `dongxiao_suppliers` 或用户确认属于动销单的，或疑似微信动销的）：`channel = "待确认"`、`contact = "待补充（微信/飞书）"`，在汇报中单独列出，方便用户随口补一句微信名即可写入。

### Step 3：幂等写入 Excel 台账
将采集结果保存为临时 JSON（如放入 `<Artifact Directory>/scratch/dongxiao_upsert_YYYY-MM-DD.json`），结构示例：
```json
[
  {
    "order_id": "6932289131793906822",
    "order_time": "2026-12-22 16:10",
    "channel": "飞书",
    "contact": "张三",
    "product": "新款奶芙小羊抱枕 95cm ×1",
    "amount": 29.80,
    "logistics_status": "已签收",
    "signed_date": "2026-12-25",
    "follow_status": "未跟进",
    "remark": "互拍差价已结清，圆通 YTxxxx"
  }
]
```
运行幂等更新（按 `order_id` 匹配，不会覆盖已手工补录的微信联系人名或已完成的绿色状态）：
```powershell
& "C:\Users\Administrator\AppData\Local\Programs\Python\Python311\python.exe" "d:\Desktop\FMajor\抖店\doudian_master\tools\dongxiao-log\update_dongxiao_sheet.py" --upsert-json "<json_path>" --summary
```

### Step 4：精简汇报与待办提醒（加图 + 加链接规范）
向用户输出简明看板，包含 4 块：
1. **今日新增动销单**：数量、联系人（渠道）、订单号、商品与金额；
2. **物流签收预警（最核心）**：列出所有「已签收但未完成」的订单、签收日期、15 天截止日与剩余天数（剩余 ≤3 天标红加急）；
3. **待补充联系人（微信/其他）**：列出抖店有单但飞书未匹配到的订单，用户直接回复「xxx 是微信名 xxx」即可回写；
4. **状态更新指令**：提醒用户若某些订单已发提醒或已完成，可直接回复订单尾号或联系人名，由 Agent 批量更新为「已提醒待反馈（黄）」或「已完成（绿）」。
5. **📌 图文与直达链接要求**：汇报清单与 JSON 中凡涉及商品、1688 货源或订单，尽量附带商品主图或关键物流/订单页截图（如有，存 `data/assets/dongxiao/` 或复用 `data/assets/main_images/<product_id>/`），并附完整可点击链接：关联商品的**抖店编辑链接**（`https://fxg.jinritemai.com/ffa/g/create?product_id=<id>`）、**1688 源链接**（如已知 `https://detail.1688.com/offer/<offer_id>.html`）、抖店订单管理/详情页及评价管理链接（`https://fxg.jinritemai.com/ffa/maftersale/comment`）。

---

## 配色规范（沿用第 8 课模板）

- **空白**：未跟进（刚下单或运输中）
- **浅橙色**：已签收待跟进（提醒尽快联系对应联系人）
- **黄色**：已提醒待反馈（已通知对方，等待闭环）
- **绿色**：已完成（闭环归档）
- **灰色**：已关闭/退款取消

---

## 每日定时提醒（配合 `/schedule`）

建议用户在聊天中执行 `/schedule` 配置每日晚间固定提醒（例如每天 **20:30** 或 **21:00**，此时当天动销基本拍完且快递签收节点已同步），推荐指令：
> 每天 21:00 执行 `doudian-dongxiao-log` Skill：检查今天飞书与抖店后台的动销订单、刷新历史未闭环订单的物流签收状态，更新 `data/抱抱玩具屋_动销记录表.xlsx` 并汇报今日新增与已签收待跟进清单。
