# 真实 Competitor Monitor

## 目标

完成一次真实的 competitor monitor observe Run，最终交付的数据字段覆盖率至少 95%，不使用 fixture、旧快照或猜测值填充，并将技术问题与解决方案记录到 Obsidian。

## 范围

- 包含：Compass 真实候选、抖音真实详情/竞争证据、晓风/1688 真实货源证据、Run/manifest 覆盖率核验、Obsidian 技术记录。
- 不包含：发布、铺货、改价、商品编辑或任何写操作。

## 验收标准

- [x] 正式 live observe Run 完成，`run.json` 与步骤状态一致。
- [x] 报告 manifest、候选数、证据引用和字段覆盖率证明 >=95% 真实有值。
- [x] 未用 fixture、旧快照或猜测值填充缺失字段；缺失值必须有 warning/来源说明。
- [x] 启动层已改为隐藏 Node，避免 npm/cmd 闪现。
- [x] 晓风已验证真实 1688 offer，并改为单一绑定浏览器批量采集。
- [x] 技术问题已记录到 Obsidian。
- [ ] 正式门控 `formalReportSelected=true` / `top5CandidateIds` 非空（需连续 4 日 formal 历史；当前仍不足）。

## 当前状态

状态：PARTIAL  
当前阶段：修复后 live observe `b2290357` 已完成；`ecom_track_secuid` / 进店店名链路已上线。  
当前任务：提高多候选详情打开成功率；对「搜索结果实际多为官方店」场景接受 strict=1。  
下一步：后续自然日继续 observe 攒 formal 历史；可选再探针非官方同款多卖家品。

## 阻塞问题

- 已解决：串组回退、截图冒号路径、误优先 `sec_author_id`。
- 本轮 live：`live_shop_via_product_share:ecom_track_secuid` + `live_shop_via_enter_store:Jellycat官方旗舰店` 已出现；Jellycat `strictShopCount=1`（5 peer 去重后仍 1 店，含 `unknown`）。
- 豹豹/名创本轮详情多未打开（`live_product_detail_not_opened`），覆盖率低于上轮。
- 仍未通过正式门控：`insufficient_history_expected`。

## 验证记录

- 2026-07-26：Compass 真实采集 5 候选；5 候选晓风批量 probe 均返回 3 条真实 offer，成本下限 855-2700 fen，运费/平台费未观测则保留未知。
- 2026-07-26：正式 Run `b6380bba-80b0-41a5-b4cf-9db2af0d3f97` 因 UiAutomator2 socket hang-up 停止，未生成正式报告。
- 2026-07-27：`adb devices -l` 当前返回 `4cc03910 device`。
- 2026-07-27：隐藏 Node 启动器正式执行 Run `21334c8a-00b9-4daa-bc6e-2c720daf05d0`，进程正常 `exit code=0`，未产生 CMD 闪现；Compass 5/5 候选真实，晓风 5/5 候选各 3 条真实 1688 offer；抖音 5/5 有真实标题与销量，但价格、变体和可用状态未满足，成本上限均为空、运费仅 1/5 观察到。
- 2026-07-27：单候选抖音只读回归再次返回真实标题与销量，但 `priceFen=null`、`live_search_stable_product_id_missing`；确认不是正式 Run 才出现的偶发统计问题，未继续扩大 Run 或填充假价格。
- 2026-07-27：定位到价格缺失的根因：原实现点击列表后不验证 Activity，实际仍停留在 `SearchResultActivity`，却把搜索页标题/销量当成详情解析；修复为 W3C pointer 点击 + 列表兜底 + `ProductDetailActivity` 轮询验证。真实回归已拿到 `priceFen=21400`、SKU `21400/21900`。
- 2026-07-27：已验证的详情 XML 仍不包含 16-20 位商品 ID，也没有 `productId/itemId/awemeId/商品ID` 键；因此稳定 ID 缺失是抖音无障碍树/页面暴露限制，不能从普通数字猜测。
- 2026-07-27：分享链接接入同一已验证详情会话后，真实回归确认 `identityStatus=confirmed`、`productId=3761402720850935845`、匹配字段 `id/product_id/promotion_id`；结果数组已安全使用该确认 ID，详情价格只在 ID 相同的结果上回填。
- 2026-07-27：全量真实 Run `6b023d9b-9134-4aac-8829-90e5bd48daa0` 已完成；Compass 5/5、晓风 5/5 有真实数据，抖音 2/5 价格有值、1/5 分享 ID 已确认，另 1/5 未进入详情。manifest `top5CandidateIds=[]`、`evidenceRefs=[]`、`formalReportSelected=false`，仍未达到 95%。
- 2026-07-27：继续诊断后确认：详情价格空值是抓取早于异步价格节点渲染；已增加详情内容轮询。商品卡标题点击不进入详情；已增加多个卡片目标和 FrameLayout 坐标尝试。分享失败候选在两次重试中都得到与当前候选不一致的重定向 ID，已安全拒绝，未伪造确认。
- 2026-07-27：候选 `3827818987157323899` 的单候选回归已确认真实分享 ID `3805886549736947860`，重定向字段为 `id/product_id`；该 ID 与 Compass 候选不同，已作为真实来源 ID保留并标记 `share_product_id_differs_from_candidate`，不再伪造相等。
- 2026-07-27：修复后全量 Run `b79ef4af-c49c-408e-8d76-57fb99210c28` 完成；5/5 Compass、5/5 晓风真实可用，抖音 3/5 有价格与分享链接确认，2/5 未进入详情；透明字段覆盖率 `58/80=72.5%`，manifest 仍无 top5/evidenceRefs，未验收。
- 2026-07-27：增加搜索结果稳定等待和失败后刷新 XML 重试后，全量 Run `cdccc46b-700f-414a-80f6-4c7bca139c6f` 中抖音 5/5 均进入详情、价格、分享链接和确认字段有值；透明覆盖率升至 `71/80=88.8%`。仍因历史、严格同款、晓风成本上限/运费及 manifest formal gate 未达到 95%。
- 2026-07-28：修复晓风 live 成本：优先包邮行填运费、`upperFen` 取观测 offer 价格区间、价格解析避开 `￥5048H` 粘连；抖音详情过滤 `<¥1` 噪声价；manifest 写入真实 `evidenceRefs`。
- 2026-07-28：今日 live Run `b25efa16-2cdd-4196-b079-d9cf3f6fc473`（`--force --date=2026-07-28`）全部步骤 succeeded，exit 0。Compass 5/5、晓风 5/5、抖音 5/5 有标题/销量/价格/分享/变体。透明 16×5 字段覆盖率 `79/80=98.8%`（仅 1 个候选无包邮文案故 freight 仍 null）。`evidenceRefs=11`，`integrity.ok=true`。`formalReportSelected=false`、`top5=[]` 因 `insufficient_history_expected`，未伪造。报告：`reports/competitor-monitor/2026-07-28/b25efa16-2cdd-4196-b079-d9cf3f6fc473/index.html`。
- 2026-07-28：多店同款改造 live 验证——搜索多卡深挖 + 标题 token Jaccard 匹配 + 详情无店名时点「进店」读 `空谷精选百货`。短查询「暗黑兔兔玩偶毛绒包挂件恶霸」得到 `strictShopCount=1`（`shop:空谷精选百货`），`strict_same` 标题正确；同屏第二家卖家未稳定出现，`>=2` 仍待复验。单测 `test:competitor-monitor` 59/59 通过。
- 2026-07-28：截图确认首屏已有「空谷精选百货 + 三颗岩石优选百货」两家同款；原滚动 `0.72→0.32`（约 40% 屏）会整页跳过第二家。改为约 15% 小滑 + 只采当前视口坐标后，live 复验 `strictShopCount=2`（`鑫心优选好物` / `三颗岩石优选百货`），`trusted=true`。截图落盘 `.data/scroll-probe/`。
- 2026-07-28：按「进店→店铺分享抽 id」探路：进店成功进 `ECStoreActivity`，但店铺页分享面板无「复制链接」（仅生成图片/私信/微信等）。改从**商品分享**首跳 Location 提取 `sec_author_id` 作为 `shopId`（`secuid:…`），进店仍用于店名；已写入 `identity.ts` / live search 路径。证据 `.data/shop-share-probe/`。
- 2026-07-28：首次全日 observe 因截图目录 `shop:jellycat官方旗舰店` 含冒号在 Windows 上 mkdir 失败（Run `d04b5e5c` partial）。已修 `safeScreenshotDirName`；重跑 Run `6f981a68-4639-4567-a449-8a66ebc4d309` 全步骤 succeeded。Jellycat `strictShopCount=1`（开 5 家详情但仅 1 个去重 shopId）、名创 `=1`；豹豹 3 候选详情未打开。报告：`reports/competitor-monitor/2026-07-28/6f981a68-4639-4567-a449-8a66ebc4d309/index.html`。同款表存在跨候选串成员嫌疑（失败候选挂上 Jellycat/名创成员），待查。
- 2026-07-28：串组根因 = `variantsForCandidate` 无匹配时 `return pack.variants`；已改为只返回本候选（空则空）。secuid 碰撞根因 = 误优先顶层 `sec_author_id`（跨店相同），探针里真正分店的是 `ecom_share_track_params.secuid`；已改优先 ecom track，进店成功时用 `shop:名` 覆盖弱 secuid。单测 64/64，已用存盘 fixture 重渲 `6f981a68` 报告（豹豹成员清空）。
- 2026-07-28：修复后 live Run `b2290357-babc-45c1-897c-93a6ef0f0559` 全步骤 succeeded。警告已出现 `ecom_track_secuid` + 进店 `Jellycat官方旗舰店`；Jellycat 开 5 peer 仍 `strictShopCount=1`（搜索结果实为同店/官方店为主）。其余 4 候选详情未打开。报告：`reports/competitor-monitor/2026-07-28/b2290357-babc-45c1-897c-93a6ef0f0559/index.html`。Top5 仍空（历史不足）。
