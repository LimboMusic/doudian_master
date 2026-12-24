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
- **巡检报告**：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\competitor\<YYYY-MM-DD>_同行巡检.md`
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

### 3. 解读结果并沉淀到 Obsidian 经营日志
- 读取生成的 `data/reports/competitor/<YYYY-MM-DD>_同行巡检.md`，向用户汇报最低价、中位价、均价、头部销量及毛利建议，并追加记录到 `obsidian-kb/Journal/<YYYY-MM-DD>.md`。
