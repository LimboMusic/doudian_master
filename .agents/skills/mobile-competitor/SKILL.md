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
- **巡检报告**：`d:\Desktop\FMajor\抖店\doudian_master\data\reports\competitor\<YYYY-MM-DD>_同行巡检.md`（按需同步生成 JSON 供工作台渲染；汇报必附精确直达 URL：`http://127.0.0.1:4180/competitor?tab=watched`、`http://127.0.0.1:4180/competitor?tab=reports` 或 `http://127.0.0.1:4180/reports?file=competitor/<YYYY-MM-DD>_同行巡检.md`）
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

### 3. 解读结果并输出报告（主图视觉过滤 + 多维检索 + 加图加链接硬规范）
- 读取生成的 `data/reports/competitor/<YYYY-MM-DD>_同行巡检.md`（及原始 JSON 与 `data/assets/competitor/<YYYY-MM-DD>/` 截图），向用户汇报价格带、毛利空间、低价内卷风险与接力款切换建议，并追加记录到 `obsidian-kb/Journal/<YYYY-MM-DD>.md`。
- **📌 硬规 1：主图视觉同款三级过滤（严禁把「同词异品」混进同款均价！）**
  - 即使在同一搜索关键词下，也必须**逐卡目视核对主图**，与本店商品主图比对后严格分为三级：
    - **A 级（完全同款）**：同版型、同五官、同结构；
    - **B 级（高度相似替代款）**：同品类同形态但版型/细节不同；
    - **C 级（同词异品）**：仅标题蹭词、主图明显是不同商品（如把坐姿穿衣公仔、半圆床头靠枕混入长条趴趴抱枕）。
  - **计算同款最低价/中位价/毛利空间时，必须剔除 C 级同词异品**，单列「A 级真同款价格带」，防止高价异品拉高虚假中位价、掩盖真实低价内卷。
  - 每次落盘截图后须肉眼校验截图确实为目标搜索结果页（防止并发进程或误返回导致截成搜索历史页）。
- **📌 硬规 2：多维度竞品检索矩阵（不止搜关键词）**
  - 当关键词搜索出现大量「同词异品」或需要找接力款/爆款卖点时，按需组合以下 5 种检索方式：
    1. **以图搜款 / 拍同款**：点击抖音搜索框右侧相机图标上传本店实拍主图，视觉直出 100% A 级真同款；
    2. **抖音 `#话题` 检索**：搜索核心 `#话题` 标签（如 `#奶芙小羊`、`#小羊抱枕`、`#2027羊年`、`#送闺蜜礼物`），查看短视频挂车爆款、买家评论痛点与新起量替代造型；
    3. **商详页「相似推荐 / 找同款 / 看了又看」**：点开本店或 A 级竞品详情页下滑抓取平台算法判定的直接竞品池；
    4. **电商罗盘「商品卡流失去向」**：反向定位真正抢走本店点击流量的 Top 竞店与价位；
    5. **蝉妈妈商品库 + 场景长尾词**：交叉核验近 7/30 天商品卡动销趋势与达人占比。
- **📌 硬规 3：图文与直达链接硬规范**
  - **尽量加图**：巡检报告与工作台数据中须尽量附带**本店商品参照主图**、**真机抖音商城搜索瀑布流截图**与**头部同款竞品商品截图**（存入 `data/assets/competitor/<YYYY-MM-DD>/` 或 `data/reports/competitor/`，通过相对路径或 `/api/file?path=assets/...` 引用，支持点击放大）。
  - **尽量加链接**：必须同时附带：
    1. **本店主力商品链接**：抖店编辑页 `https://fxg.jinritemai.com/ffa/g/create?product_id=<id>` 与罗盘单品页 `https://compass.jinritemai.com/shop/product-detail?product_id=<id>`；
    2. **同行竞品 / 竞店链接**：已抓取到的同行商品 C端页 `https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=<id>`、蝉妈妈链接或竞店主页 URL（严禁伪造未实抓的 ID）。
