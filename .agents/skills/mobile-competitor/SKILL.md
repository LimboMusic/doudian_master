---
name: mobile-competitor
description: >-
  通过连接电脑的 Android 真机（Appium / UiAutomator2）在抖音商城搜索本店在售主力商品同款，
  采集同行价格带、销量热度并对照 config/shop-rules.json 中的参考成本生成同行巡检报告。
  当用户说“手机看同行”、“巡检小羊玩偶同款价格”、“跑一下手机同行巡检”、“看看同行卷不卷”时使用。
  （注：竞店找品法、找新竞店与每日竞店台账追踪已统一收口至 doudian-product-selection 技能，避免分散管理。）
---

# 手机端主力品同款巡检 Skill

## 适用场景与原则
- **职责单一**：专注对 `config/shop-rules.json` 中已配置 `competitor_search_keyword` 的**本店在售主力商品**执行真机同款价格带巡检（防卷价）；若要做「竞店找品法 / 找新白牌竞店 / 维护 `抱抱玩具屋_竞店日常追踪表.xlsx`」，统一走 **`doudian-product-selection`**（流程 7 & `references/competitor-shops.md`）。
- **核心目标**：判断当前主力品是否已被 1688 同行打穿利润空间，辅助决策「继续推 / 调价 / 准备下一个接力品」。

## 配置文件与产物路径
- **监控名单**：`d:\Desktop\FMajor\抖店\doudian_master\config\shop-rules.json`（`watched_products[].competitor_search_keyword` 与 `cost_reference`）
- **巡检报告**：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\competitor\<YYYY-MM-DD>_同行巡检.md`（按需同步生成 JSON 供工作台渲染；汇报必附精确直达 URL：`http://127.0.0.1:4180/reports?file=competitor/<YYYY-MM-DD>_同行巡检.md`）
- **真机截图资产**：`d:\Desktop\FMajor\抖店\doudian_master\data\assets\competitor\<YYYY-MM-DD>\`（或 `data\reports\competitor\` 同级附件目录，严禁包含收货地址等隐私）
- **原始 JSON**：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\competitor\<YYYY-MM-DD>_<关键词>.json`
- **页面结构快照（排错用）**：`d:\Desktop\FMajor\抖店\doudian_master\logs\mobile-crawl\last-page.xml`

## 执行步骤

### 1. 检查真机与 Appium 状态
1. 先执行 `adb devices` 确认已连接在线真机（若未连接或锁屏，提示用户连接/解锁并开启 USB 调试）。
2. 检查本地 `127.0.0.1:4723` 是否已启动 Appium；未启动时先在后台运行 `npm run mobile:dev`。

### 2. 运行同行巡检脚本
- 按 `config/shop-rules.json` 自动巡检全部配置了搜索词的主力品：
  ```bash
  npm run mobile:competitor
  ```
- 或指定单个关键词巡检：
  ```bash
  node tools/mobile/scripts/mobile-crawl.mjs 奶芙小羊抱枕
  ```
- 离线演练：`npm run mobile:competitor:dry`

### 3. 解读结果并输出报告（加图 + 加链接规范）
- 读取生成的 `data/reports/competitor/<YYYY-MM-DD>_同行巡检.md`（及原始 JSON），向用户汇报最低价、中位价、均价、头部销量及毛利建议，并追加记录到 `obsidian-kb/Journal/<YYYY-MM-DD>.md`。
- **📌 图文与直达链接硬规范**：
  - **尽量加图**：巡检报告与工作台数据中须尽量附带**真机抖音商城搜索瀑布流截图**与**头部同款竞品商品截图**（存入 `data/assets/competitor/<YYYY-MM-DD>/` 或 `data/reports/competitor/`，通过相对路径或 `/api/file?path=assets/...` 引用，支持点击放大）。
  - **尽量加链接**：必须同时附带：
    1. **本店主力商品链接**：抖店编辑页 `https://fxg.jinritemai.com/ffa/g/create?product_id=<id>` 与罗盘单品页 `https://compass.jinritemai.com/shop/product-detail?product_id=<id>`；
    2. **同行竞品 / 竞店链接**：已抓取到的同行商品 C端页 `https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=<id>`、蝉妈妈链接或竞店主页 URL。
