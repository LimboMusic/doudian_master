---
updated_at: "2026-07-28 09:02 +08:00"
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
## System Edge retry

- After explicit user authorization, all existing `msedge.exe` processes were force-terminated.
- Two read-only attempts using `EDGE_USER_DATA_DIR=system` (second with `EDGE_PROFILE_DIRECTORY=Default`) both failed before page navigation: Playwright Edge persistent context timed out after 180 seconds with `DevTools non-default --user-data-dir`.
- No conclusion about the API can be drawn from this attempt; the blocker is attaching to the system Edge profile. Probe-started Edge processes were cleaned up afterward.

## 2026-07-26 真实 Run 技术问题与解决方案

- cmd 闪现根因：`scripts/run-appium-with-log.mjs` 原先使用 `spawn("appium", { shell: true })`，Windows 会经过 `cmd.exe`；`npm run dev` 还会额外产生 `npm.cmd -> cmd.exe -> tsx -> node`。解决：Appium 改为直接启动 Node 的 Appium `index.js`，`shell:false`、`windowsHide:true`，stdout/stderr 写入 `.data/mobile-appium-process.log`；真实 Run 改用直接 `node node_modules/tsx/dist/cli.mjs src/cli.ts` 入口。验证进程树无本次新增 cmd，Appium 4730 `/status` ready。
- 这次启动层验证 Run `eccf33cf-ae1f-4be1-a4e9-fbc1d21a2451` 因外层等待超时停在 `preflight`，不作为正式报告；启动方式修复不等于数据采集完成，仍需单独重新执行并审计 manifest。

- 手机已恢复并确认 ADB 在线：UDID `4cc03910`，UiAutomator2 `7.6.2`；Appium `3.4.2` 可建立真实 session。仅有设备在线不能证明采集成功，仍需检查 Run evidence 与 manifest。
- Xiaofeng 隔离 Edge profile 曾被项目 profile 的残留 Edge parent/crashpad 进程占用。只清理命令行明确包含 `.data/edge-profile` 的 PID，未触碰用户系统 Edge；随后 `launchEdgePersistentContext()` 探针成功。
- 抖音 live 原先直接把当前页面当商品详情，真实页面实际是商品搜索结果页，因此产生 `not_on_verified_product_detail`。已改为先执行真实搜索，再使用现有列表 XPath/商品卡坐标点击进入详情；构建和 competitor-monitor 54/54 测试通过。
- Windows 的 `npm run dev` 会产生 `npm.cmd -> cmd.exe -> tsx -> node` 多层进程；这解释了用户看到的多个 cmd，并不代表重复造数。Appium 前台输出管道断开还会触发 `EPIPE`，导致服务退出；曾尝试 4723/4724/4725/4727，服务可短暂 ready 但 Run 中途仍退出。
- Run `bb6524e4-373b-45fc-ad44-c16cee1f16b3`、`3060e5db-35fa-453f-86dc-43427684324e`、`b1195ec9-6f92-46d6-b8d5-bbe63520bb09` 和 `f21b5a32-db75-441e-8c06-fa9930f112b7` 均为 partial/失败，不能作为正式日报；最后一次因 Appium 中途退出而停止，未达到 95% 有值要求。
- 结论：当前真实采集链路仍未满足“最终数据 95% 以上有值”。禁止用 fixture、旧报告或部分字段填充来补齐；下一步应先解决 Appium 进程生命周期/日志托管，再重新做全链路 Run，并逐字段审计 manifest。
- 启动层托管验证 Run `90a84f02-bad1-4986-936a-e5af2a3fd10d`：Appium 4731 在整个手机采集阶段保持 ready，进程树无 `cmd.exe`；抖音产生了真实 Appium session 日志，但 Run 后续卡在 Xiaofeng live/Edge 阶段，约 3 分钟无 `run.json` 更新，最终手动停止。该 Run 停在 `preflight`、无 report manifest、formal=false，不得作为正式日报。
- 当前剩余 blocker 已从“cmd 闪窗/Appium 进程退出”收敛为“Xiaofeng live Edge profile 采集不返回 + 抖音页面未稳定进入已验证详情（`live_search_input_missing`、`not_on_verified_product_detail`、`live_detail_price_missing`）”。下一次应先做单候选 source-level probe 和超时边界，再扩大到全量 Run。

## 2026-07-26 continuation: hidden launch and same-session evidence

- Xiaofeng initially clicked the generic `#/xf_gyl` route. The observed real low-price source entry is `a[href*="#/home/aliFindLowGoods"]`; after following it, the browser was bound and exposed an `https://air.1688.com/` frame.
- A source-level live Xiaofeng collect returned real offers, including `3761402720850935845` with offers `xf-live-993341367161`, `xf-live-1059736520993`, and `xf-live-1063679936959`, plus real `detail.1688.com/offer/{id}.html` URLs. Cost remained partial (`lowerFen=1955`, `upperFen=null`, `uncertain=true`) with `xiaofeng_live_cost_partial`; no freight or upper bound was invented.
- Douyin search results use RecyclerView id `e-0`. The title hit target `[47,2287][671,2347]` was verified by entering `ProductDetailActivity`; a manual title tap produced real `priceFen=21300`, sales `20`, and no warnings. The collector now prefers title hit targets and refuses to parse a page unless the activity is verified as product detail.
- The search collector now retains detail XML parsed in the same verified session before deleting the session. If a later Appium session cannot stay on detail, the workflow reuses only that observed detail object and emits `detail_reused_from_verified_search_session`; it does not fill missing stable competitor ids or prices.
- Formal live Run `0d2576ef-2510-4705-9ba2-df0ea9a3abe5` was started through the hidden direct-Node launcher. No new CMD window was created by the launcher. Compass returned 5 real candidates, but only one historical record exists (`insufficient_history_expected`). The run was stopped at the Xiaofeng stage after it looped back to the service-market entry instead of the verified low-goods route; `run.json` stayed `formalReportSelected=false` and no formal manifest was accepted.
- A minimal live probe reproduced that the route itself can succeed in about 70 seconds and return three real 1688 offers. The full-run delay was repeated per-candidate browser launch, not evidence of a valid report. `collectXiaofengSourcesBatch()` now reuses one bound browser and one `air.1688.com` frame for the five candidates. A five-candidate live probe returned 3 offers and a real partial cost for every candidate, with varied observed lower costs (855-2700 fen); freight/platform fees remain explicitly unknown.

## 2026-07-26 mobile session interruption

- Formal Run `b6380bba-80b0-41a5-b4cf-9db2af0d3f97` reached real Compass collection with 5 candidates, but the phone UiAutomator2 session hung on WebDriver `back` and produced `socket hang up`. The Run was stopped before report rendering. The code now uses Android keycode back and bounds recovery attempts.
- After stopping, the stale UiAutomator2 state made new Appium sessions time out. Restarting hidden Appium was insufficient; ADB reported phone `4cc03910` as `offline` after `adb kill-server`, `adb start-server`, and `adb reconnect offline`. No further live mobile Run is valid until the device returns to `device` state.

## 2026-07-26 continuation: ADB authorization

- After the UiAutomator2 recovery attempt, `adb devices -l` changed from `offline` to `unauthorized`. This is an external Android USB-debug authorization state, not a report-data failure. Live mobile collection is intentionally paused until the phone authorizes this computer again.

## 2026-07-25 correction: wrong Compass contract

- The earlier `market_hot_sale` conclusion is superseded. The user’s working Edge page is `/shop/chance/rank-product` and its successful request is `/compass_api/shop/mall/product_rank/product_card_hot_v2`.
- The successful request uses `cate_id=2,1000001467,1000001476`, `rank_type=3`, and `date_type=1`; the response is `code=0` with rows in `data.card_list`.
- Therefore the previous `11001` result proves only that the old endpoint was unsuitable for this 商品卡榜 flow. It must not be recorded as proof that the active browser login/session is invalid.

## 2026-07-27 formal live Run audit

- Run: `21334c8a-00b9-4daa-bc6e-2c720daf05d0`; `run.json` status is `completed`, process exit code was `0`, and the hidden Node launcher produced no new CMD flashing.
- Compass returned 5 real candidates. Xiaofeng returned 3 real 1688 offers for each of the 5 candidates, with real `detail.1688.com/offer/{id}.html` URLs and observed lower costs. Upper cost remained unknown for all 5; freight was observed for only 1/5. These unknowns remain null and are not fabricated.
- Douyin returned real observed titles and sales ranges for 5/5 candidates through the verified search session, but `sourceStatus` remained `unavailable`; `priceFen` was null for 5/5, variants were empty for 5/5, and no stable live search product IDs or strict same-shop peers were obtained.
- Manifest integrity was structurally OK, but `top5CandidateIds=[]` and `evidenceRefs=[]`; `formalReportSelected=false`. A transparent candidate-field audit over 16 fields × 5 candidates found `56/80 = 70.0%`, below the required 95%. This Run is partial and is not an accepted formal report.
- Next probe: isolate the raw Douyin detail XML/price node in a single live candidate before another full Run. The acceptance gate remains closed until the real fields are stable.

### Single-candidate price regression

- 2026-07-27 16:17 Asia/Shanghai: one read-only live search for the first Compass candidate successfully entered the verified detail session and returned a real title plus sales range `1000-30000`.
- The same probe returned `priceFen=null`, `skus=[]`, and `live_search_stable_product_id_missing`; no stable Douyin product ID was exposed in the live search XML. This reproduces the formal Run's missing-price condition, so it is not safe to claim >=95% coverage or rerun a full report yet.

### Root cause and fix: search page mistaken for detail

- The debug probe captured `activity=.search.activity.SearchResultActivity` after the old coordinate tap. Both search and the mistaken "detail" XML had no `¥/￥` or stable ID markers; the parser was reading a search result page, not a product detail page.
- `openFirstLiveResult()` previously waited 5 seconds and returned without checking the Activity. The subsequent `parseDetailXml()` therefore produced a title/sales-looking object with no price, and the second Appium session later emitted `not_on_verified_product_detail`.
- Fix: use W3C touch pointer with touchAction fallback, poll up to 6 seconds for `ProductDetail|product_detail|detail`, try the existing list-row fallback if the first tap does not transition, and return `live_product_detail_not_opened` instead of parsing the wrong page.
- Real regression after the fix entered the detail flow and returned observed `priceFen=21400` with SKU prices `21400` and `21900`; this confirms the price problem was primarily page-state verification/tap reliability.

### Remaining root cause: stable product ID exposure

- On a verified detail page, the raw XML was 197771 bytes but contained no 16–20 digit number and no keyed `productId`, `itemId`, `awemeId`, or `商品ID` field. The live search XML likewise exposed no usable keyed ID.
- Solution boundary: only accept an ID from a verified share-link redirect or an explicitly keyed platform field. Do not map an arbitrary numeric field or the Compass candidate ID to the Douyin product, because that would create false same-product evidence. Until share-link capture is reused within the verified detail session or the platform exposes a keyed ID, variants and strict same-product groups remain legitimately empty.

### Same-session share-link ID solution

- Share collection is now executed before the search Appium session closes, using the verified ProductDetail session. The identity layer receives the copied short URL and first-hop redirect, then requires the existing two-key whitelist cross-check.
- Real regression: `identityStatus=confirmed`, product ID `3761402720850935845`, matched keys `id/product_id/promotion_id`, and no `live_search_stable_product_id_missing` warning. The confirmed share ID is used as the search result ID only when it matches the opened detail identity; observed detail price is likewise reused only for that same ID.
- This solves identity acquisition for this candidate. It does not by itself unlock four-day formal history, strict same-product peers, or complete freight/upper-cost evidence; those remain separate acceptance gates.

## 2026-07-27 full Run after same-session share-link change

- Run: `6b023d9b-9134-4aac-8829-90e5bd48daa0`; completed normally with hidden Node and no CMD flashing. `dataSources`: Compass `available`, Xiaofeng `available`, Douyin `degraded`; `formalReportSelected=false`.
- Compass produced 5 candidates. Xiaofeng produced real offers for all 5 candidates. Douyin detail results: candidate `3761402720850935845` had real price `21400`; candidate `3745984808455635142` had real price `590` and a confirmed share identity with `id/product_id/promotion_id`; candidate `3756928664114168234` had real price `3400`; candidate `3827818987157323899` had no price because the share/detail session was not verified; candidate `3749146312264777768` did not open verified detail.
- The manifest remains structurally valid but has `top5CandidateIds=[]` and `evidenceRefs=[]`; warnings include `insufficient_history_expected`, `strict_same_insufficient_no_similar_fill`, and `xiaofeng_live_cost_partial`. This Run is partial and not a 95% accepted report.
- Transparent candidate-field audit for this Run: `59/80 = 73.8%` non-empty across 16 fields × 5 candidates. Present: all Compass identity/rank/history fields, 4/5 Douyin titles/sales, 3/5 Douyin prices, 1/5 confirmed share identities/variants, and all 5 Xiaofeng offers/URLs/prices/lower costs. Missing: 2/5 Douyin price, 4/5 share identity, all upper costs, and 4/5 freight observations.
- The same-session share-link implementation is proven on one full-run candidate, but mobile navigation still needs a per-candidate recovery loop before another formal Run can be trusted.

## 2026-07-27 follow-up diagnosis: detail navigation, price timing, and share mismatch

- A focused probe for candidate `3827818987157323899` initially returned `live_product_detail_not_opened`. Tagged navigation evidence showed the first target was only a title strip `[47,1203][632,1263]`; the Activity stayed `.search.common.activity.ECSearchActivity`, and the XPath fallback found no element.
- Fix: retain title targets but also derive bounded `FrameLayout` card centers, try multiple targets, then use the XPath fallback. The same candidate subsequently reached `com.bytedance.android.shopping.anchorv4.containers.ProductDetailActivity`.
- The first verified detail XML was captured before asynchronous price rendering. A later source poll found real `¥170.12`, `券后价`, and `已售33`; parsed detail price became `17012` with observed SKU prices `17012` and `17512`. The fix is a bounded detail-source poll, not a guessed price.
- Share-link identity initially became `unresolved` because the schema regex accepted only alphanumeric share codes; the live short-code contract also permits `_` and `-`. The regex now accepts `[A-Za-z0-9_-]+`.
- After that fix, two share attempts for this candidate returned a redirect ID different from the expected candidate ID. The code now retries once, closes the share panel only if it is still visible, and rejects `share_product_id_mismatch` rather than accepting a stale/wrong link. This is a real source mismatch, not an empty-field parsing issue.
- `detailToSnapshot` now preserves `matchedIdFields` and the actual share `copyMethod`, so a confirmed share identity is visible in the detail evidence rather than only in the identity snapshot.
- Final focused regression: the same candidate produced detail price `17012` and confirmed share ID `3805886549736947860` with keys `id/product_id`. Because this differs from Compass candidate ID `3827818987157323899`, the result carries `share_product_id_differs_from_candidate`; the ID is retained as real source evidence but is not treated as strict same-product equivalence.

## 2026-07-27 full Run after detail/share fixes

- Run `b79ef4af-c49c-408e-8d76-57fb99210c28` completed with process exit code 0 and no CMD flashing. Compass and Xiaofeng were `available`; Douyin was `degraded`.
- Douyin candidates: 3/5 had real detail prices and confirmed share links with ID fields; 2/5 did not enter verified detail. Two confirmed share IDs differed from the Compass candidate IDs and were retained with `share_product_id_differs_from_candidate`, not treated as strict same-product identity.
- Xiaofeng remained 5/5 available with real offers; cost upper bounds and most freight observations remained unknown and were left null.
- Transparent audit: `58/80 = 72.5%` across 16 candidate fields × 5 candidates. Manifest integrity was structurally OK but `top5CandidateIds=[]`, `evidenceRefs=[]`, and `formalReportSelected=false`; this is still partial, not a >=95% accepted report.

## 2026-07-27 full Run after search-stability retry

- Run `cdccc46b-700f-414a-80f6-4c7bca139c6f` completed with exit code 0. The prior `live_product_detail_not_opened`, `live_detail_price_missing`, and `not_on_verified_product_detail` warnings disappeared.
- Search results now wait for both parsed titles and card coordinates, then refresh the XML and retry navigation once. In this Run all 5/5 candidates entered verified detail, had real price values, and had share URLs with confirmed ID fields. Two IDs differed from Compass IDs and remained explicitly flagged as source-identity differences.
- Transparent candidate-field audit: `71/80 = 88.8%`. Remaining nulls are primarily `upperFen` and freight observations, plus domain gates for four-day history and strict same-product evidence. Manifest still has `top5CandidateIds=[]`, `evidenceRefs=[]`, and `formalReportSelected=false`; no false completion claim.

## 2026-07-28 cost/price fixes and 95% coverage Run

### Fixes (real evidence only)

- Xiaofeng live cost now prefers free-shipping rows (`包邮`) for freight=`0`, and sets `upperFen`/`lowerFen` from the observed offer price range. No invented platform fees.
- Price parser rejects glued SLA text such as `￥5048H支揽率` → `50`, and Douyin detail ignores `<¥1` accessibility noise before choosing a median price.
- Report manifest now records real `evidenceRefs` artifact paths instead of an empty array.

### Run

- Run `b25efa16-2cdd-4196-b079-d9cf3f6fc473`, reportDate `2026-07-28`, all steps succeeded, process exit 0.
- Report: `reports/competitor-monitor/2026-07-28/b25efa16-2cdd-4196-b079-d9cf3f6fc473/index.html`
- Data sources: Compass `available`, Xiaofeng `available`, Douyin `degraded` (shopId still provisional / strict peers insufficient).
- Transparent audit: `79/80 = 98.8%` across 16 fields × 5 candidates. Only one candidate lacked observed free-shipping text, so freight stayed null with `xiaofeng_live_cost_partial`.
- Manifest: `evidenceRefs=11`, `integrity.ok=true`, `candidateCount=5`. `top5CandidateIds=[]` and `formalReportSelected=false` remain blocked by `insufficient_history_expected` (need four consecutive formal days). No fixture or guessed history was written.

### Remaining blockers for formal top5

- Consecutive formal snapshot chain length < 4.
- Live search peers still lack stable `shopId` in the accessibility tree, so `strictShopCount=0`.
