---
updated_at: "2026-07-24 00:30 +08:00"
---

# 竞品监控 live 阻塞与解决方法（2026-07-24）

> 本页记录本轮真实 observe 排查中的问题、证据和可复用解决方法。只记录状态、路径、ID、数量和错误码；不记录密码、Cookie 值、token、完整登录态 JSON 或剪贴板原文。

相关代码：`src/features/competitor-monitor/`、`src/features/xf-ali-find-low-goods/`、`src/utils/config.ts`

## 结论摘要

- 登录态问题已解决：从现有 Edge profile 导出根目录 `session.json`，并让配置优先使用它；`session.json` 已加入 `.gitignore`。
- 晓风绑定问题已解决：不能单独直达晓风低价货源页，必须先从抖店工作台首页进入服务市场，再点击晓风入口；同一浏览器上下文继续进入 1688 空中页面。
- 晓风真实搜索已验证：能进入 `air.1688.com` 并返回真实 1688 offer 链接和价格。搜索结果没有足够证据时必须降级，不能把默认热销行当作标题匹配。
- Compass 仍阻塞日报候选：正确页面和登录态下，`market_hot_sale` 返回 HTTP 200 但 `st/code=11001`，消息为“当前网络不稳定”或“请求过于频繁”。因此没有榜单候选，不能声称日报达到 95%真实字段覆盖。

## 1. 登录态与跨域 profile

### 问题

`.data/storage-state.json` 只覆盖抖店常用域，不能可靠承载 `fuwu.jinritemai.com`、`xfdyorder.zzbtool.com`、`1688.com` 和 Compass 的完整上下文。直接用一个新浏览器打开晓风时，会出现没有绑定店铺或无法获取店铺信息。

### 解决

1. 使用隔离 Edge profile：`EDGE_USER_DATA_DIR=.data/edge-profile`。
2. 运行 `rtk npm run dev -- --save-session=edge`，通过抖店工作台断言后导出 `session.json`。
3. `src/utils/config.ts` 的登录态优先级为：`SESSION_JSON_PATH` → 根目录 `session.json` → `.data/session.json` → `STORAGE_STATE_PATH` → `.data/storage-state.json`。
4. 导出的文件只作为本地登录态使用，必须保持 gitignored。

验证：本轮 `session.json` 含 121 个 Cookie，域集合覆盖 Compass、抖店、服务市场、晓风和 1688；未输出或保存 Cookie 值。

## 2. 晓风店铺绑定与真实采集

### 问题

直接 `goto` `https://xfdyorder.zzbtool.com/.../aliFindLowGoods` 可能没有店铺绑定；即便页面打开，也可能只是默认热销列表，不能证明标题搜索已生效。

### 解决

- `navigateToXiaofengViaDoudian()` 固定执行：
  `fxg.jinritemai.com` 工作台首页 → `fuwu.jinritemai.com` 服务市场 → 搜索并点击“晓风上货-商品管理搬家”。
- 保留服务市场交接产生的 `loginCode` 和新标签页，不提前用一次性参数做直达跳转。
- 等待晓风 SPA 路由、`#/home/aliFindLowGoods` 和 `air.1688.com` frame；必要时只在已进入晓风域后使用 hash fallback。
- 只在空中页面存在真实搜索框、实际提交搜索并观察到商品行后解析 offer；否则返回 `unavailable/degraded` 警告。

### 真实验证

2026-07-24（北京时间）真实 probe 返回 3 条 1688 offer，价格分别为 2785、7925、2355 分，offer ID 为 `1056873577568`、`1006214942086`、`1003469573978`。这些结果来自 `detail.1688.com/offer/{id}.html`，不是 fixture。

### 采集器修复

- 搜索提交失败时 fail-closed：返回 `xiaofeng_live_search_not_observed`，不采集默认热销行。
- 中文标题使用二字词拆分；例如“毛绒盲盒”拆成“毛绒”和“盲盒”，仍要求至少两个语义词命中。
- `offerId` 优先使用真实 1688 offer 数字 ID，避免截断 Base64 导致不同商品 ID 碰撞。
- 运费或成本页面没有明确展示时保持 `null` 并记录 `xiaofeng_live_cost_not_observed`；不得用猜测值补齐。

## 3. Compass 榜单阻塞

### 已确认事实

- 正确页面：`https://compass.jinritemai.com/shop/chance/product-rank`，不是 `fxg.jinritemai.com` 下的旧路径。
- 页面正常登录，显示真实业务区间 `2026/07/16–2026/07/22`。
- 实际请求路径：`/compass_api/shop/product/product_rank/market_hot_sale`。
- 前端 bundle 同时注册了 `market_hot_sale_rank_v2`，并存在新路由 `/shop/chance/rank-product`；实际打开新旧路由都仍调用旧 `market_hot_sale`。将同一页面请求参数改到 v2 接口后，仍返回 `st/code=11001`。
- 页面实际发送的榜单参数已核对：`page_no`、`page_size`、`industry_id`、`category_id`、`brand_type`、`price_bin`、`search_info`、`rank_data_type`、`begin_date`、`end_date`、`date_type`、`activity_id`，采集器没有漏传关键筛选参数。
- Compass 页面 localStorage 中的 `COMPASS_CONTEXT`、`SLARDARecom_login` 和权限标记均存在；`has_competitor_permission` 的 `curr_shop_opening/is_show` 为 true，但 `threshold_result` 为 false。该权限门槛需作为平台侧排查项记录，不能在代码中绕过。
- 响应是 HTTP 200，但 `st=11001`、`code=11001`；消息交替为“当前网络不稳定，请稍后再试”和“请求过于频繁，请稍后再试”。
- 页面显示“暂无数据”，没有可解析的榜单行。

### 已排除的原因

- 缺少 `session.json`：已排除，已导出并验证跨域登录态。
- 错误 Compass 域名/404：已排除。
- 类目筛选无数据：切换类目前后仍返回 11001。
- headless 反爬：headless、headed、持久化 Edge 都复现。
- 旧随机 Cookie：临时 context 清除 `gd_random` 后仍复现。
- SSO 未刷新：已在同一 Edge profile 直接打开 Compass 并重新导出 session，仍复现。

### 处理原则

- 不把 `11001` 当作空榜单成功；应保留 `rank_xhr_timeout` / 限流警告并降级报告。
- 采集器在 Compass 榜单启动请求、窗口切换和重试之间默认等待 30 秒，配置项为 `COMPETITOR_MONITOR_COMPASS_RANK_RETRY_DELAY_MS`，范围 1000–300000 毫秒。
- 不用 fixture、旧缓存或不同日期的数据冒充今日榜单。
- 只有真实 `1d` 榜单行出现后，才能进入 Douyin 深挖和晓风候选采集。

## 4. 最新日报与验证结果

最新 live Run：`ad1e6793-4ec4-44f2-805d-831e5f3b3e43`，日期 `2026-07-24`。

- 报告：`reports/competitor-monitor/2026-07-24/ad1e6793-4ec4-44f2-805d-831e5f3b3e43/index.html`
- `candidateCount=0`。
- Compass 的搜索词和本店商品仍有真实数据，但没有榜单候选，不能生成完整候选详情。
- 报告状态必须视为 `PARTIAL`，不满足“每个字段真实有值 / 95%真实数据”。

验证命令：

```powershell
rtk npm run build
rtk npm run test:competitor-monitor
```

结果：构建通过，53/53 测试通过。

## 后续恢复条件

Compass 服务端解除 `11001` 限流后，使用同一 `session.json` 重新执行 live observe；先确认 `rankRows > 0`，再执行完整日报，并按报告 manifest 逐字段核算真实覆盖率。若仍无榜单行，继续保持 `PARTIAL`，不得标记目标完成。
## Latest retry after cooldown

- Run: `429e3541-692c-4115-a869-b97bce008603`
- Started: `2026-07-24 21:52` (Asia/Shanghai); completed after approximately five minutes.
- Compass collection respected the new `30s` request cooldown. The run completed with `dataSources.compass=degraded`, `candidateCount=0`, and no formal report selected.
- Evidence warnings: `compass_preflight_degraded`, `browser_rank_xhr_timeout`, `browser_rank_7d_xhr_timeout`, `browser_rank_30d_xhr_timeout`, `rank_1d_live_missing`, `rank_7d_live_missing`, `rank_30d_live_missing`, `no_rank_candidate`.
- Report: `reports/competitor-monitor/2026-07-24/429e3541-692c-4115-a869-b97bce008603/index.html`
- Conclusion: increasing the interval prevented an aggressive retry burst, but did not remove the Compass-side blocker. This run is not a 95% real-data success and must remain partial/degraded.
## Page-level API verification

- Probe time: `2026-07-24`; page title: `商品排行-总榜-抖音电商罗盘`; final URL: `https://compass.jinritemai.com/shop/chance/product-rank`; no login wall and no 404.
- The real page request is `GET /compass_api/shop/product/product_rank/market_hot_sale` with the expected rank/date/filter query keys.
- The response is `HTTP 200` but the body is `{ "code": 11001, "st": 11001, "data": null, "msg": "当前网络不稳定，请稍后再试" }`.
- Conclusion: the collector is using the page's current API path; `candidateCount=0` is caused by the platform response/rate-limit or permission gate, not by selecting the wrong endpoint. The page screenshot also shows the rank table area empty.
## User browser comparison

- User-provided screenshot shows the same `product-rank` route and date range with real rows under the active shop `抱抱玩具屋`.
- Therefore the earlier conclusion is refined: the endpoint path is correct, but the automation context is not equivalent to the user's active browser context. `session.json` may lack the active shop binding or fresh browser-generated signing/session state even though the page can load.
- A system Edge persistent-profile probe was not run because the user's Edge profile was open and locked; do not force-close the user's browser. Next proof step is to reuse the active profile after the user closes Edge, or export fresh state from that exact active shop context.
