# 抱抱玩具屋 · 动销率体检与滞销商品清理报告（2026-12-28）

> **快捷入口**：[抖店商品管理（售卖中）](https://fxg.jinritemai.com/ffa/g/list?sov_draft_status=0&sov_goodsType=0) · [电商罗盘商品列表](https://compass.jinritemai.com/shop/commodity/product-list) · [工作台查看](http://127.0.0.1:4180/reports?file=dongxiao_cleanup_2026-12-28.md&category=滞销清理)
> **数据口径**：抖店后台「售卖中」全量 **68 件**商品（2026-12-28 20:58 实时拉取；真实上架天数沿用 12-25 基线 `+3` 天校正，剔除重编/重新上架时间干扰） + 电商罗盘近 7 天（`2026/12/21 - 2026/12/27`，全量 90 条） + 电商罗盘近 30 天（`2026/11/28 - 2026/12/27`，全量出单商品 11 件） + `抱抱玩具屋_动销记录表.xlsx`（7 条记录） + `config/shop-rules.json` 体验分风控 + `copyright_audit_2026-12-25.md` 排雷结果。
> **执行原则**：本报告为**严格只读体检与分级建议**，未对任何商品执行下架或删除。**须经您明确确认具体 `product_id` 清单后方可执行。**

---

## 一、全店动销率与分母体检总览

| 核心指标 | 今日当前（12-28） | 12-25 体检基线 | 较 12-25 变化 | 健康目标线 | 诊断结论 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **全店在售链接数（分母）** | **68 件** | 54 件 | **+14 件** | ≤ 100 件 | 🟢 **低于 100 件红线**；新增 14 件纯白牌新品（12-26 凌晨 6 + 晚间 5 + 12-28 晚间 3），无旧品下架 |
| **近 30 天有成交在售链接（分子）** | **8 件** | 10 件 | **-2 件** | 稳步提升 | 全店近 30 天共 **11 件**出单（**3 件已下架**）；2 件老品（`3849922409146745317` 搪胶挂件、`3854002295234757007` 趴趴狗）成交滚出 30 天窗口；`3851716294663602256` 芙崽娃衣 1 单已全额退款 ¥16.08 |
| **全店近 30 天动销率** | **11.76%**（`8 / 68`） | 18.52%（`10 / 54`） | **-6.76%** | 保底 ≥ 30% / 优秀 ≥ 40% | 🔴 **逼近 10% 不合格线！** 新铺 14 件新品迅速放大分母 + 2 老品滚出窗口导致动销率急跌，需立刻清理底部死链并重点推进主力新品破零 |
| **近 30 天动销单核验** | **6 条确认 + 1 待确认** | 6 条确认 | +1 待确认 | 真实自然单驱动 | 6 条飞书动销落在 `奶芙小羊`（4 单 ¥276.48）与 `摇尾巴小狗`（2 单 ¥64.00），剔除后仍分别余 **75 单**与 **2 单**（含 1 条 12-26 待确认单 ¥12.80，至少 1 单真实自然单 ¥14.62） |
| **上架 < 3 天新品（红线 7 保护）** | **14 件** | 16 件 | -2 件 | 给足 3 天观察窗 | 🟢 含 12-26 凌晨 6 件 + 12-26 晚间 5 件 + 12-28 晚间 3 件，全部严格保护 |

### 清理后动销率测算与冲刺 30%+ 路径

- **方案 A｜基础滞销清理（🟠 7 件 + 🔴 1 件 = 共 8 件）**：在售降至 **60 件**，动销率回升至 **13.33%**（`8 / 60`，+1.57 个百分点）。
- **方案 B｜协同版权排雷扩展清理（方案 A + 4 件 0 销高危 IP = 共 12 件）**：一并清理 `3858480380525019528`（Pingu，310 曝光）、`3858654526559093051`（轻松熊拉链，143 曝光）、`3858657743430877344`（轻松熊自嘲熊，3 曝光）、`3861039272832401812`（**已满 5 天脱离红线 7**，CHANEL 双 C 暗雷，11 曝光）。在售降至 **56 件**，动销率升至 **14.29%**（`8 / 56`，+2.52 个百分点）。
- **冲刺 30%+ 核心抓手**：单靠清理分母（56 件在售）动销率约 14.3%。要站稳 **30% 保底线**，必须依赖 **分子破零**（在 56 件基数下新增 **9 个破零链接** 即可达 `17 / 56 = 30.36%`）。
  - **重点破零梯队**：`3849922409146745317` 多彩搪胶挂件（541 曝光，12-27 CTR 9.23%，急去圣诞词改新年）、`3859213555056378164` 奶白卷毛 wink 小羊（118 曝光 / 换图后 CTR 5.93%）、`3851619928524325199` 大眼猫咪（103 曝光 / 2.91% 待换首图）、`3861041209820709040` 手工钩织毛线小羊（45 曝光 / CTR 11.11%）、`3860699225188860142` 发羊财小羊（19 曝光 / CTR 21.05%）、`3859580905840574582` 三色布艺羊（CTR 50.00%），以及 12-26/28 新上的 14 款纯白牌高净利新品。
- **🚨 跨日 P0 经营提醒（来源：2026-12-28 日志）**：
  1. **7 折限时券续期**：原券 `7718646450225316106` 原定 `2026/12/27 23:59:59` 到期，若尚未完成「复制续期」，务必先核实并续期新券（把 `3861749241462521948` 睡帽小羊及今日新上 3 款一并勾入）；
  2. **去圣诞词改新年**：在售多款标题仍含「圣诞节/平安夜」（如 `3849922409146745317`、`3859216905273475121`、`3859213555056378164`、`3859776442825048082` 等），应尽快批量替换为「新年/元旦/春节」；
  3. **体验分品退与破损连涨**：12-28 最新品退率连升 9 日至 **`1.439%`**、包装破损率首次破 1% 达 **`1.0204%`**，`蓝莓小挂件`（`3852331969752990147`）虽受红线 1 保护但必须立刻补尺寸对比图或单独评估止血。

### 附：近 30 天（`2026/11/28 - 2026/12/27`）已下架出单品与动销台账核验

- **已下架但仍在近 30 天成交榜单中的 3 件商品**（不计入当前在售分子与分母）：
  - `3851721981133193619`（睡衣派对可爱小猪毛绒玩具玩偶公仔布娃娃网红生日礼物送女生，24 单 / 成交 ¥612.04 / 退款 ¥125.06 / 净成交 ¥503.16）
  - `3854199500704972871`（捉趣大厨小猪毛绒玩具玩偶公仔布娃娃可爱圣诞节生日礼物送女生，3 单 / 成交 ¥53.19 / 退款 ¥35.46 / 净成交 ¥17.73）
  - `3852904613447598371`（艾斯德掌心豆袋玩偶香氛桌伴玩偶可爱安抚玩偶动物公仔可爱挂件，3 单 / 成交 ¥21.54 / 退款 ¥7.18 / 净成交 ¥14.36）
- **本地动销台账 7 条记录核验**（`data/抱抱玩具屋_动销记录表.xlsx`）：
  1. `2026-12-22 14:11` 灶灶｜奶芙小羊 65cm×3｜¥69.12（`6920815811292834885`，已签收 12-25）
  2. `2026-12-22 19:07` 美汁汁~｜摇尾巴可爱小狗×1｜¥12.80（`6920808213951098555`，已签收 12-24 / 已完成闭环）
  3. `2026-12-22 19:09` 小周｜摇尾巴可爱小狗×4｜¥51.20（`6920825102314777779`，已签收 12-24）
  4. `2026-12-22 19:10` 暖阳｜奶芙小羊 65cm×3｜¥69.12（`6920794256668044636`，已签收 12-25）
  5. `2026-12-23 16:58` 小娜｜奶芙小羊 65cm×3｜¥69.12（`6920840827754131154`，已签收 12-27）
  6. `2026-12-23 17:21` 小娜｜奶芙小羊 65cm×3｜¥69.12（`6920847304768499249`，已签收 12-26）
  7. `2026-12-26 19:13` **待确认（微信/飞书/自然单）**｜摇尾巴可爱小狗×1｜¥12.80（`6932768406722019246`，中通 `79224340457870` 运输中）

---

## 二、四级分类汇总（68 / 68 零遗漏校验通过）

| 级别 | 数量 | 占比 | 处理策略 |
| :--- | :---: | :---: | :--- |
| 🟢 **白名单保护（绝不动）** | **35 件** | 51.47% | 近 30 天有成交 8 件 + 历史销冠/曾出单老品 2 件 + 上架 < 3 天新品 14 件 + 2027 羊年应季布局品 11 件（严格锁死不参与批量清理） |
| 🟡 **待优化观察** | **25 件** | 36.76% | 高曝光/高点击待换首图或调券 4 件 + **0 销高危 IP 待拍板清理 4 件**（含今日脱离红线 7 的双 C 暗雷） + 3～6 天冷启动观察窗 17 件 |
| 🟠 **建议下架放仓库** | **7 件** | 10.29% | 圣诞节过季+白底图驳回 1 件 + **跨过 7 天淘汰线（8天）曝光 < 30 且 0 点击 0 销 6 件**（其中 3 件部分 SKU 售罄） |
| 🔴 **建议彻底删除** | **1 件** | 1.47% | 上架满 19 天跨过生死线、7 天 4 曝光 0 点击 0 销 + 实锤含「JOOKI 捉趣」LOGO |

---

## 三、🟢 白名单保护（绝不动）（共 35 件）

> 严格依据 7 条白名单红线锁定。**特别风控提醒**：`3852331969752990147` 蓝莓小挂件 7 天曝光飙至 628，但品退率连升 9 日至 `1.439%`，务必立即补尺寸对比图或由您单独评估止血；`3851716294663602256` 芙崽娃衣近 30 天 1 单已全额退款且白底图驳回+含 `fuzozo` 商标词，若不打算留也可人工提前处置。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3852901909488861417.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3852901909488861417`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3852901909488861417) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3852901909488861417) | 新款奶芙小羊抱枕睡觉长条毛绒玩具趴趴羊玩偶生日礼物送闺蜜公仔 | 50天 | 968 / 27 / 2.79% | 79单 (143) | **[红线1+红线5]** 店铺Top1主爆款（近30天79单/¥2,013.26；剔除12-22~23飞书动销4单¥276.48后余**75单真实大盘成交**，绝对保护）；⚠️高危IP（标题直写奶芙小羊，与绿光派对投诉同源，需备替代品） |
| 2 | <img src="/api/file?path=assets/cleanup/3859216905273475121.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859216905273475121`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859216905273475121) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859216905273475121) | 2027羊年吉祥物软萌小羊公仔挂件钥匙挂饰闺蜜萌生日元旦圣诞礼物 | 16天 | 326 / 5 / 1.53% | 6单 (8) | **[红线1+红线6]** 近30天6单/¥257.93（净成交¥257.93，退款¥67.51）；中风险（白色卷毛小羊，留意非绿光派对同源）；⚠️标题含圣诞词建议改新年/元旦 |
| 3 | <img src="/api/file?path=assets/cleanup/3852331969752990147.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3852331969752990147`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3852331969752990147) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3852331969752990147) | [蓝莓运]小红书拦霉运蓝莓毛绒公仔玩偶摆件包包挂件钥匙扣挂件 | 53天 | 628 / 24 / 3.82% | 4单 (11) | **[红线1]** 近30天4单/¥16.00（真实自然单，净¥9.00）；🚨**全店品退头号风控**：体验分品退率连升9日至`1.439%`，7天曝光628，请立即在详情页首屏补手掌/硬币尺寸对比图或由用户单独拍板止血下架；中风险（网红文创热梗衍生） |
| 4 | <img src="/api/file?path=assets/cleanup/3851633240733515895.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851633240733515895`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851633240733515895) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851633240733515895) | 摇尾巴可爱小狗拉线吱吱叫毛绒玩具背包玩偶送挂链子组合装礼物 | 56天 | 72 / 4 / 5.56% | 4单 (12) | **[红线1]** 近30天4单/¥91.42（剔除飞书确认动销2单¥64.00后余2单；扣12-26待确认¥12.80后仍≥1单真实自然单¥14.62） |
| 5 | <img src="/api/file?path=assets/cleanup/3853829680608182401.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3853829680608182401`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3853829680608182401) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3853829680608182401) | 拉开蛋糕小熊生日快乐毛绒公仔高颜值礼盒情侣女生送闺蜜生日礼物 | 45天 | 59 / 3 / 5.08% | 4单 (4) | **[红线1]** 近30天4单/¥56.17（净成交¥56.17，退款¥0.00）；中风险（网红创意机关礼盒） |
| 6 | <img src="/api/file?path=assets/cleanup/3808744311554703776.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3808744311554703776`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3808744311554703776) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3808744311554703776) | 小萝卜玩偶正版海底小纵队毛绒公仔玩具娃娃生日礼物送女生 | 288天 | 424 / 11 / 2.59% | 3单 (89) | **[红线1+红线5]** 近30天3单/¥61.20（净成交¥61.20，退款¥0.00）；⚠️高危IP（《海底小纵队》大IP+标正版，严禁动销） |
| 7 | <img src="/api/file?path=assets/cleanup/3827034846312661863.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3827034846312661863`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3827034846312661863) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3827034846312661863) | 【福利款】10厘米花娃娃三角洲行动麦晓雯玩偶麦小鼠努努挂件骇爪公 | 189天 | 209 / 10 / 4.78% | 1单 (18) | **[红线1]** 近30天1单/¥16.32（净成交¥16.32，退款¥0.00）；⚠️高危IP（《三角洲行动》麦晓雯/骇爪周边，严禁动销） |
| 8 | <img src="/api/file?path=assets/cleanup/3851716294663602256.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851716294663602256`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851716294663602256) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851716294663602256) | 【福利款】fuzozo芙崽娃衣头套帽子蜜蜂衣服可爱手工钩织玩偶配饰娃 | 56天 | 60 / 2 / 3.33% | 1单 (2) | **[红线1]** 近30天1单/¥16.08（**已全额退款¥16.08**，历史2件好评100%）；⚠️白底图驳回+fuzozo商标词高危，供用户确认是否保留；⚠️白底图被驳回；⚠️高危商标词（fuzozo芙崽） |
| 9 | <img src="/api/file?path=assets/cleanup/3849922409146745317.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3849922409146745317`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3849922409146745317) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3849922409146745317) | 多彩毛绒可爱玩偶新款搪胶挂件公仔礼物儿童大耳朵蕾丝圣诞节礼物 | 66天 | 541 / 19 / 3.51% | 0单 (166) | **[红线5]** 历史总销166件（全店销冠）、近7天541曝光全店Top3（12-27 CTR飙至9.23%！）；上月成交刚滚出30天窗口故本月暂记0单，严禁批量清理；⚠️部分SKU售罄；⚠️高危IP（撞脸泡泡玛特Labubu/洛丽兔 + 历史低价高邮违规记录）；⚠️标题含圣诞词建议改新年/元旦 |
| 10 | <img src="/api/file?path=assets/cleanup/3859213555056378164.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859213555056378164`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859213555056378164) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859213555056378164) | 新款羊年奶白卷毛wink小羊挂件治愈毛绒玩偶可爱圣诞元旦生日礼物 | 16天 | 118 / 7 / 5.93% | 0单 (0) | **[红线6+红线3]** 2027羊年应季布局品（元旦/春节旺季前保护），12-25换图后CTR从2.04%飙至5.93%；⚠️标题含圣诞词建议改新年/元旦 |
| 11 | <img src="/api/file?path=assets/cleanup/3861041209820709040.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861041209820709040`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861041209820709040) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861041209820709040) | 可爱手工钩织毛线小羊玩具挂件冬季毛绒包挂饰新年小礼物送闺蜜 | 5天 | 45 / 5 / 11.11% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护），纯白牌高点击黑马(CTR 11.11%) |
| 12 | <img src="/api/file?path=assets/cleanup/3854002295234757007.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3854002295234757007`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3854002295234757007) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3854002295234757007) | 可爱趴趴狗玩偶小狗娃娃公仔毛绒玩具抱枕女生睡觉生日礼物圣诞节 | 44天 | 39 / 2 / 5.13% | 0单 (1) | **[红线1/历史曾出单]** 历史真实出过1单（已滚出近30天窗口）、近7天39曝光/CTR 5.13%（>5%），按保守白名单保护；⚠️标题含圣诞词建议改新年/元旦 |
| 13 | <img src="/api/file?path=assets/cleanup/3860699225188860142.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860699225188860142`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860699225188860142) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860699225188860142) | 2027羊年吉祥物发羊财小羊毛绒公仔礼物新年年会礼品软萌玩偶娃娃 | 8天 | 19 / 4 / 21.05% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护）；⚠️部分SKU售罄；中风险（主图带「官方品质」角标） |
| 14 | <img src="/api/file?path=assets/cleanup/3860346844647391256.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860346844647391256`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860346844647391256) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860346844647391256) | 站姿铃铛小羊公仔毛绒玩具可爱卷毛绵羊萌趣布偶送女友伴手礼摆件 | 9天 | 13 / 1 / 7.69% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护） |
| 15 | <img src="/api/file?path=assets/cleanup/3859958628895293834.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859958628895293834`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859958628895293834) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859958628895293834) | 2027可爱萌趣小羊玩具礼物羊年吉祥物公仔生肖羊玩偶羊年礼品LOGO | 11天 | 10 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护） |
| 16 | <img src="/api/file?path=assets/cleanup/3861406125274562955.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406125274562955`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406125274562955) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406125274562955) | 2027羊年可爱仿真卷角绵羊公仔毛绒玩具治愈抱枕摆件送闺蜜礼物 | 3天 | 9 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护） |
| 17 | <img src="/api/file?path=assets/cleanup/3859959739337278004.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859959739337278004`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859959739337278004) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859959739337278004) | 2027年新款可爱吉祥物微笑小羊毛绒玩具抱枕公仔礼物沙发摆件娃娃 | 12天 | 9 / 1 / 11.11% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护） |
| 18 | <img src="/api/file?path=assets/cleanup/3861570212293902769.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861570212293902769`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861570212293902769) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861570212293902769) | 猪猪苹果布娃娃毛绒玩具卧室摆件公仔送女生闺蜜新年礼物 | 1天 | 6 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 19 | <img src="/api/file?path=assets/cleanup/3861401177472238354.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861401177472238354`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861401177472238354) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861401177472238354) | 2027羊年吉祥物小羊玩偶毛绒公仔沙发抱枕靠枕新年伴手礼送闺蜜 | 3天 | 6 / 1 / 16.67% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护） |
| 20 | <img src="/api/file?path=assets/cleanup/3859960683953258515.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859960683953258515`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859960683953258515) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859960683953258515) | 萌宝小羊年吉祥物公仔礼物小羊玩具生肖羊玩偶儿童布娃娃年会礼品 | 12天 | 6 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护）；中风险（主图带营销角标） |
| 21 | <img src="/api/file?path=assets/cleanup/3859961313434403157.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859961313434403157`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859961313434403157) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859961313434403157) | 2027羊年吉祥物公仔三色布艺羊毛绒玩偶公司年会礼品可定制logo | 11天 | 4 / 1 / 25.00% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护） |
| 22 | <img src="/api/file?path=assets/cleanup/3859580905840574582.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859580905840574582`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859580905840574582) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859580905840574582) | 2027羊年吉祥物三色布艺羊公司年会毛绒玩偶公仔礼品圣诞元旦礼物 | 14天 | 4 / 2 / 50.00% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护），超高点击率(CTR 50.00%)；⚠️标题含圣诞词建议改新年/元旦 |
| 23 | <img src="/api/file?path=assets/cleanup/3861570235966555038.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861570235966555038`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861570235966555038) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861570235966555038) | 二合一翻转熊猫小浣熊变形玩偶大号40cm公仔趣味女生生日礼物 | 1天 | 3 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 24 | <img src="/api/file?path=assets/cleanup/3861767731313509304.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861767731313509304`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861767731313509304) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861767731313509304) | 送闺蜜女生生日礼物毛绒可换衣鲨鱼变装小熊娃娃公仔玩偶元旦礼物 | 1天 | 2 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 25 | <img src="/api/file?path=assets/cleanup/3861578267605729770.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861578267605729770`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861578267605729770) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861578267605729770) | 可爱腮红大尾巴小狐狸毛绒玩偶公仔蓬松抱枕女生生日礼物治愈 | 1天 | 2 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 26 | <img src="/api/file?path=assets/cleanup/3861569555063243699.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861569555063243699`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861569555063243699) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861569555063243699) | 情侣礼服可爱西高地小狗毛绒玩偶领带头纱公仔婚庆情人节礼物 | 1天 | 2 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 27 | <img src="/api/file?path=assets/cleanup/3861769554611011883.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861769554611011883`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861769554611011883) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861769554611011883) | 送朋友情侣可爱天使小羊玩偶公仔柔软超萌毛绒玩具女生生日礼物 | 1天 | 1 / 0 / 0.00% | 0单 (0) | **[红线7+红线6]** 12-26发布(1天)，未满3天起量观察窗 |
| 28 | <img src="/api/file?path=assets/cleanup/3861749275973255786.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861749275973255786`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861749275973255786) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861749275973255786) | 女生生日礼物可爱蛋壳鸡玩偶抱枕睡觉床头毛绒玩具送闺蜜 | 1天 | 1 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 29 | <img src="/api/file?path=assets/cleanup/3861571790685995224.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861571790685995224`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861571790685995224) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861571790685995224) | 长条陪睡大号黄油猫咪抱枕毛绒玩具床上靠枕送女生生日礼物 | 1天 | 1 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 30 | <img src="/api/file?path=assets/cleanup/3861571208826978675.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861571208826978675`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861571208826978675) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861571208826978675) | 卷毛可爱炸毛小黄鸭公仔玩偶丑萌搞怪毛绒玩具送女生新年礼物 | 1天 | 1 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 31 | <img src="/api/file?path=assets/cleanup/3862131813820531095.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862131813820531095`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862131813820531095) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862131813820531095) | 可爱圆柱卷毛小羊长条抱枕独立内胆可拆洗夹腿抱睡玩偶女生礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7+红线6]** 12-28晚间新发布(0天)，未满3天起量观察窗 |
| 32 | <img src="/api/file?path=assets/cleanup/3862141623299342362.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862141623299342362`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862141623299342362) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862141623299342362) | 可爱抱心兔兔毛绒玩具呆萌奶瓶兔公仔羽绒棉抱枕新年送女生礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-28晚间新发布(0天)，未满3天起量观察窗 |
| 33 | <img src="/api/file?path=assets/cleanup/3861993099119166354.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861993099119166354`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861993099119166354) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861993099119166354) | 软体大兔子毛绒玩具长条抱枕可拆洗独立内胆睡觉陪伴女生礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-28晚间新发布(0天)，未满3天起量观察窗 |
| 34 | <img src="/api/file?path=assets/cleanup/3861768657155785392.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861768657155785392`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861768657155785392) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861768657155785392) | 女孩床上夹腿玩偶可爱长条趴狗公仔毛绒玩具可拆洗内胆陪睡觉抱枕 | 1天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-26发布(1天)，未满3天起量观察窗 |
| 35 | <img src="/api/file?path=assets/cleanup/3861749241462521948.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861749241462521948`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861749241462521948) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861749241462521948) | 送女生闺蜜生日礼物可爱睡帽小羊玩偶公仔超萌娃娃情侣陪伴舒心 | 1天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7+红线6]** 12-26发布(1天)，未满3天起量观察窗（提醒确认是否已勾入续期后的7折券） |

---

## 四、🟡 待优化观察（有曝光待换主图/调券，或 3～6 天冷启动中）（共 25 件）

> 本组默认不参与滞销清理。其中 **4 件 0 销量高风险 IP 款**（`3858480380525019528` Pingu、`3858654526559093051` 轻松熊拉链、`3858657743430877344` 轻松熊自嘲熊，以及**今日已满 5 天脱离红线 7 的 `3861039272832401812` 双 C 暗雷**）在方案 B 中单列，供您拍板一并消雷清理。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3858480380525019528.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858480380525019528`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858480380525019528) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858480380525019528) | 正版Pingu企鹅包包挂件玩具小玩偶公仔钥匙扣装饰背包挂饰女娃娃 | 19天 | 310 / 8 / 2.58% | 0单 (0) | 近7天310曝光（连涨升至Top4，红线3高曝光但CTR仅2.58%）；⚠️部分SKU售罄；⚠️极高危国际IP（美泰Pingu企鹅公仔官方正版LOGO，严禁动销） — **建议用户拍板转方案B清理（0销强维权美泰IP，严禁动销）** |
| 2 | <img src="/api/file?path=assets/cleanup/3858654526559093051.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858654526559093051`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858654526559093051) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858654526559093051) | 轻松熊拉链款藏礼物书包挂件毛绒玩偶娃娃生日圣诞节礼物送女生 | 19天 | 143 / 9 / 6.29% | 0单 (0) | 近7天143曝光/9点击/CTR 6.29%（红线3达标待优化）；⚠️极高危国际IP（San-X轻松熊Rilakkuma背面拉链款）；⚠️标题含圣诞词建议改新年/元旦 — **建议用户拍板转方案B清理（0销国际大IP）** |
| 3 | <img src="/api/file?path=assets/cleanup/3851619928524325199.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851619928524325199`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851619928524325199) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851619928524325199) | 可爱大眼猫咪玩偶毛绒玩具暹罗三花猫公仔治愈解压猫团子摆件娃娃 | 56天 | 103 / 3 / 2.91% | 0单 (1) | 近7天103曝光/CTR 2.91%（红线3高曝光待换首图/调券）、历史曾出1单100%好评，优先走`doudian-main-image`优化 |
| 4 | <img src="/api/file?path=assets/cleanup/3859776442825048082.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859776442825048082`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859776442825048082) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859776442825048082) | 可爱苹果解压毛绒玩具治愈桌伴玩偶闺蜜生日圣诞平安夜元旦礼物 | 13天 | 36 / 1 / 2.78% | 0单 (0) | 近7天36曝光/1点击/CTR 2.78%（曝光≥30待换词，建议删标题圣诞/平安夜改新年礼物+观察） |
| 5 | <img src="/api/file?path=assets/cleanup/3861219126735405070.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861219126735405070`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861219126735405070) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861219126735405070) | 亚系毛绒玩偶挂件冷帽灰星星兔软萌可爱垂耳兔包包挂饰送女生礼物 | 4天 | 19 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天19曝光），满7天再判定；中风险（垂耳兔轮廓略近Jellycat，留意后图无标） |
| 6 | <img src="/api/file?path=assets/cleanup/3861040922192117896.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861040922192117896`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861040922192117896) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861040922192117896) | 可爱仿真肉粉小香猪玩偶毛绒玩具抱枕丑萌陪睡搞怪公仔送闺蜜礼物 | 5天 | 17 / 1 / 5.88% | 0单 (0) | 上架5天处于3～6天冷启动观察窗（近7天17曝光），满7天再判定 |
| 7 | <img src="/api/file?path=assets/cleanup/3861039272832401812.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861039272832401812`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861039272832401812) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861039272832401812) | 包挂件ob11萝莉气质氛围感少女心毛绒玩偶钥匙扣送朋友闺蜜礼物女 | 5天 | 11 / 1 / 9.09% | 0单 (0) | 上架5天处于冷启动观察窗（11曝光/1点击/CTR 9.09%）；⚠️白底图被驳回；⚠️极高危视觉暗雷（主图斜挎包印CHANEL双C商标） — **⚠️12-25因红线7保护未删，今日已满5天脱离红线7，建议立即拍板转方案B清理（CHANEL双C商标暗雷）** |
| 8 | <img src="/api/file?path=assets/cleanup/3860858879994888197.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860858879994888197`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860858879994888197) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860858879994888197) | 床上侧睡夹腿神器可爱小羊长条抱枕女生睡觉抱睡玩偶拆洗靠枕玩偶 | 6天 | 9 / 0 / 0.00% | 0单 (0) | 上架6天处于3～6天冷启动观察窗（近7天9曝光），满7天再判定；中风险（疑似奶芙小羊剥离词替换款，重点核源） |
| 9 | <img src="/api/file?path=assets/cleanup/3860523284135281113.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860523284135281113`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860523284135281113) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860523284135281113) | 可爱呆萌泡芙系列小动物钥匙扣学生娃娃玩偶生日礼物公仔毛绒包包 | 8天 | 8 / 1 / 12.50% | 0单 (0) | 上架已满8天，但近7天CTR达**12.50%**(≥10%符合红线4高点击保护)，暂留观察换图/调券，切勿误删 |
| 10 | <img src="/api/file?path=assets/cleanup/3860856118062481817.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856118062481817`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856118062481817) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856118062481817) | 午睡趴枕公仔仿真动物搞怪礼物可爱仿真母鸡毛绒玩偶动物摆件 | 6天 | 8 / 0 / 0.00% | 0单 (0) | 上架6天处于3～6天冷启动观察窗（近7天8曝光），满7天再判定 |
| 11 | <img src="/api/file?path=assets/cleanup/3860517327015641135.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860517327015641135`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860517327015641135) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860517327015641135) | 可爱肥美咕咕鸡圆滚滚小鸡毛绒公仔搞怪玩偶大公鸡元旦生日礼物 | 9天 | 7 / 1 / 14.29% | 0单 (0) | 上架已满9天，但近7天CTR达**14.29%**(≥10%符合红线4高点击保护)，暂留观察换图/调券，切勿误删 |
| 12 | <img src="/api/file?path=assets/cleanup/3861038879800951013.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861038879800951013`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861038879800951013) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861038879800951013) | 酒红连帽变身小熊大号毛绒公仔可爱玩偶布娃娃元旦情人节送女友 | 5天 | 7 / 0 / 0.00% | 0单 (0) | 上架5天处于3～6天冷启动观察窗（近7天7曝光），满7天再判定；⚠️部分SKU售罄 |
| 13 | <img src="/api/file?path=assets/cleanup/3861039644430958933.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861039644430958933`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861039644430958933) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861039644430958933) | 可爱长腿苹果抱枕床上靠垫毛绒玩具公仔女生睡觉沙发装饰靠背玩偶 | 5天 | 7 / 0 / 0.00% | 0单 (0) | 上架5天处于3～6天冷启动观察窗（近7天7曝光），满7天再判定；中风险（笑脸水果细长腿略近Jellycat风格） |
| 14 | <img src="/api/file?path=assets/cleanup/3861219513081135145.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861219513081135145`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861219513081135145) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861219513081135145) | 可爱大眼猫咪毛绒趴趴玩偶公仔团团猫陪伴安抚软萌生日礼物送女生 | 4天 | 6 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天6曝光），满7天再判定；⚠️部分SKU售罄 |
| 15 | <img src="/api/file?path=assets/cleanup/3861254633322316141.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861254633322316141`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861254633322316141) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861254633322316141) | 大号猫咪靠枕小猫玩偶长条陪睡毛绒玩具公仔睡觉抱枕女生生日礼物 | 4天 | 4 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天4曝光），满7天再判定 |
| 16 | <img src="/api/file?path=assets/cleanup/3861217370186056040.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861217370186056040`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861217370186056040) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861217370186056040) | 超软可爱粉色天使翅膀小猪抱枕女毛绒玩具治愈睡觉玩偶生日礼物 | 4天 | 4 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天4曝光），满7天再判定；⚠️部分SKU售罄 |
| 17 | <img src="/api/file?path=assets/cleanup/3861217679289483441.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861217679289483441`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861217679289483441) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861217679289483441) | 变身小兔子公仔挂件可爱草莓兔玩偶创意惊喜礼物送女生闺蜜生日 | 4天 | 4 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天4曝光），满7天再判定；中风险（主图带「兔小果系列」字样） |
| 18 | <img src="/api/file?path=assets/cleanup/3861406219621237180.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406219621237180`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406219621237180) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406219621237180) | 西瓜帽猫咪熊猫毛绒玩偶软乎乎治愈公仔抱抱玩具送女生生日礼物 | 3天 | 4 / 0 / 0.00% | 0单 (0) | 上架3天处于3～6天冷启动观察窗（近7天4曝光），满7天再判定 |
| 19 | <img src="/api/file?path=assets/cleanup/3858657743430877344.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858657743430877344`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858657743430877344) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858657743430877344) | 轻松熊自嘲熊玩具公仔可爱鼻孔鸡DIY手作chicawa毛绒玩偶书包挂件 | 19天 | 3 / 1 / 33.33% | 0单 (0) | 上架19天但近7天仅3曝光/1点击(CTR 33.33%红线4高点击)；⚠️极高危四重IP（轻松熊+自嘲熊+鼻孔鸡+chiikawa） — **建议用户拍板转方案B清理（0销四重IP极高危）** |
| 20 | <img src="/api/file?path=assets/cleanup/3860856635689926990.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856635689926990`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856635689926990) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856635689926990) | 可爱减压超大捏捏抱枕安抚动物玩偶柔软抱枕毛绒玩具送女生礼物 | 6天 | 3 / 0 / 0.00% | 0单 (0) | 上架6天处于3～6天冷启动观察窗（近7天3曝光），满7天再判定 |
| 21 | <img src="/api/file?path=assets/cleanup/3860857183398920452.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860857183398920452`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860857183398920452) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860857183398920452) | 女生睡觉专用卡皮巴拉抱枕水豚吧啦毛绒玩具生日礼物玩偶公仔娃娃 | 6天 | 2 / 0 / 0.00% | 0单 (0) | 上架6天处于3～6天冷启动观察窗（近7天2曝光），满7天再判定；⚠️部分SKU售罄；中风险（头顶橘子水豚，避开水豚噜噜词） |
| 22 | <img src="/api/file?path=assets/cleanup/3861405760042959281.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861405760042959281`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861405760042959281) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861405760042959281) | 生日帽蛋糕泰迪熊毛绒玩具搂睡抱枕可爱公仔送女生闺蜜生日礼物 | 3天 | 2 / 0 / 0.00% | 0单 (0) | 上架3天处于3～6天冷启动观察窗（近7天2曝光），满7天再判定 |
| 23 | <img src="/api/file?path=assets/cleanup/3860856313626100173.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856313626100173`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856313626100173) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856313626100173) | 睡觉陪伴长条抱枕软体大兔子毛绒玩具送女生儿童生日礼物玩偶娃娃 | 6天 | 1 / 0 / 0.00% | 0单 (0) | 上架6天处于3～6天冷启动观察窗（近7天1曝光），满7天再判定；⚠️部分SKU售罄 |
| 24 | <img src="/api/file?path=assets/cleanup/3861406213254284031.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406213254284031`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406213254284031) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406213254284031) | 软体大兔子长条抱枕毛绒玩具女生睡觉夹腿玩偶娃娃陪伴生日礼物 | 3天 | 1 / 0 / 0.00% | 0单 (0) | 上架3天处于3～6天冷启动观察窗（近7天1曝光），满7天再判定；⚠️部分SKU售罄 |
| 25 | <img src="/api/file?path=assets/cleanup/3861406657783398713.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406657783398713`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406657783398713) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406657783398713) | 可爱哈士奇长条抱枕睡觉玩偶女生夹腿毛绒玩具公仔娃娃生日礼物 | 3天 | 0 / 0 / 0.00% | 0单 (0) | 上架3天处于3～6天冷启动观察窗（近7天0曝光），满7天再判定 |

---

## 五、🟠 建议下架放仓库（移出动销率分母，保留链接）（共 7 件）

> 默认动作先「下架放仓库」移出在售分母（动销率立刻回升）；确认不复用或部分 SKU 售罄无备源的，也可改选彻底删除。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3859773773494485104.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859773773494485104`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859773773494485104) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859773773494485104) | 圣诞老人娃娃公仔毛绒玩具玩偶平安夜儿童圣诞节元旦礼物布娃娃 | 13天 | 34 / 1 / 2.94% | 0单 (0) | 圣诞节已过3天彻底过季，白底图被驳回，近7天CTR仅2.94%(<5%)且0成交/0历史销量；建议立即下架放仓库移出分母（明年不复用可直接彻底删除） |
| 2 | <img src="/api/file?path=assets/cleanup/3860695969553318380.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860695969553318380`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860695969553318380) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860695969553318380) | 软萌大白海豹毛绒玩具哄睡抱抱公仔睡觉夹腿靠垫送女生生日礼物 | 8天 | 1 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅1(<30)、0点击0转化0历史销量；⚠️部分SKU售罄 |
| 3 | <img src="/api/file?path=assets/cleanup/3860701389709770818.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860701389709770818`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860701389709770818) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860701389709770818) | 可爱海豹暖手抱枕毯子三合一办公室午睡枕冬季可插手毛绒靠枕女 | 8天 | 2 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅2(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母 |
| 4 | <img src="/api/file?path=assets/cleanup/3860697578077290832.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860697578077290832`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860697578077290832) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860697578077290832) | 可爱异瞳猫咪造型毛绒玩偶大抱枕可夹腿陪睡长条抱枕送女生礼物 | 8天 | 2 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅2(<30)、0点击0转化0历史销量；⚠️部分SKU售罄 |
| 5 | <img src="/api/file?path=assets/cleanup/3860698907503887040.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860698907503887040`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860698907503887040) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860698907503887040) | 创意可爱黄油饼干猫咪毛绒玩偶软萌公仔娃娃闺蜜生日礼物送女生 | 8天 | 4 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅4(<30)、0点击0转化0历史销量；⚠️部分SKU售罄 中风险（黄油猫猫概念，留意小众原创版权） |
| 6 | <img src="/api/file?path=assets/cleanup/3860519925277918039.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860519925277918039`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860519925277918039) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860519925277918039) | 熊喵喵毛绒玩偶软乎乎治愈公仔可爱抱抱玩偶闺蜜元旦生日礼物娃娃 | 8天 | 18 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅18(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母 |
| 7 | <img src="/api/file?path=assets/cleanup/3860524241921376291.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860524241921376291`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860524241921376291) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860524241921376291) | 可爱软萌亚系小兔玩偶包挂件少女心暗黑系小熊公仔送闺蜜生日礼物 | 8天 | 20 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅20(<30)、0点击0转化0历史销量；中风险（亚系小众造型留意原创打样） |

---

## 六、🔴 建议彻底删除（0 销量死链接 / 跨过生死线 / 0 点击）（共 1 件）

> 上架已满 19 天跨过生死线、7 天曝光骤降至 4 且 0 点击 0 历史销量，同时版权排雷实锤含「JOOKI 捉趣」LOGO；若您仍想换无 Logo 图重测可改选下架，否则建议直接彻底删除消雷。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3858482128727704002.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858482128727704002`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858482128727704002) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858482128727704002) | 新款伯尔尼狗狗包卡通新款呆萌公仔包儿童学生收纳双肩包生日礼物 | 19天 | 4 / 0 / 0.00% | 0单 (0) | 上架满19天跨过14~15天生死线，近7天曝光从35骤降至4且0点击(0.00%)、0历史销量；版权排雷实锤主图左上角含「JOOKI 捉趣」LOGO（与12-14违规单同源），建议直接彻底删除消雷并瘦身分母 |

---

## 七、待用户拍板确认

本次报告为**只读体检**，尚未执行任何下架或删除操作。请回复您希望执行的方案：

- **方案 A（基础滞销清理，稳妥保权重）**：清理 **🟠 7 件 + 🔴 1 件（共 8 件）**
  - 下架放仓库（7 件）：
    - `3859773773494485104`（圣诞老人娃娃公仔毛绒玩具玩偶平安夜儿童圣诞节元旦，13天 / 34曝 / 1点）
    - `3860695969553318380`（软萌大白海豹毛绒玩具哄睡抱抱公仔睡觉夹腿靠垫送女，8天 / 1曝 / 0点）
    - `3860701389709770818`（可爱海豹暖手抱枕毯子三合一办公室午睡枕冬季可插手，8天 / 2曝 / 0点）
    - `3860697578077290832`（可爱异瞳猫咪造型毛绒玩偶大抱枕可夹腿陪睡长条抱枕，8天 / 2曝 / 0点）
    - `3860698907503887040`（创意可爱黄油饼干猫咪毛绒玩偶软萌公仔娃娃闺蜜生日，8天 / 4曝 / 0点）
    - `3860519925277918039`（熊喵喵毛绒玩偶软乎乎治愈公仔可爱抱抱玩偶闺蜜元旦，8天 / 18曝 / 0点）
    - `3860524241921376291`（可爱软萌亚系小兔玩偶包挂件少女心暗黑系小熊公仔送，8天 / 20曝 / 0点）
  - 彻底删除（1 件）：
    - `3858482128727704002`（新款伯尔尼狗狗包卡通新款呆萌公仔包儿童学生收纳双，19天 / 4曝 / 0点 / JOOKI捉趣LOGO）
  - **预期结果**：在售 `68 → 60 件`，近 30 天动销率 **`11.76% → 13.33%`**（+1.57%）
- **方案 B（协同版权排雷扩展清理 · 强烈推荐防侵权）**：在方案 A 基础上，一并下架/删除 **4 件 0 销量高危 IP 款（共 12 件）**：
  - `3858480380525019528`（Pingu 企鹅，310 曝光，美泰官方正版 LOGO）
  - `3858654526559093051`（轻松熊拉链款，143 曝光，San-X 高危 IP）
  - `3858657743430877344`（轻松熊自嘲熊，3 曝光，四重 IP 高危）
  - `3861039272832401812`（ob11 包挂件，11 曝光，**已满 5 天脱离红线 7**，CHANEL 双 C 商标暗雷）
  - **预期结果**：在售 `68 → 56 件`，近 30 天动销率 **`11.76% → 14.29%`**（+2.52%）
- **自定义调整**：请直接指定需要保留、下架或彻底删除的 `product_id` 清单（也可一并明确是否对 `3852331969752990147` 蓝莓小挂件做体验分止血下架，或清理全退+白底图驳回+高危词的 `3851716294663602256` 芙崽娃衣）。

确认后我将按白名单红线做二次校验再安全执行，并回读最新在售总数与动销率、同步更新今日经营日志。

---

## 八、方案 A 执行回执

- **执行时间**：`2026-12-28 21:39 ~ 21:41`（北京时间，本地无头 Playwright 复用 `data/browser_profile` 执行）
- **二次安全校验**：8 件目标商品操作前均逐条按精确 `product_id` 检索，实时核验历史总销量全部为 **`0`**，未触发任何跳过或误伤。
- **在售数与动销率前后对比**：
  - 20:58 报告体检基线：`68` 件在售，动销率 `11.76%`（`8 / 68`）
  - **21:39 执行前实时在售数**：**`71` 件**（20:58 至 21:39 期间新增 3 件在售，动销率 **`11.27%`** = `8 / 71`）
  - **21:41 执行后回读在售数**：**`63` 件**（精确减少 8 件；以 8 ID 逗号合并搜索「售卖中」返回 **`0` 条**）
  - **最新预估近 30 天动销率**：**`12.70%`**（`8 / 63`，较执行前即时回升 **+1.43 个百分点**；若按 20:58 原 68 件口径扣除本轮 8 件则为 `8 / 60 = 13.33%`）

| # | 商品 ID | 商品标题（简称） | 执行前实时销量 | 计划动作 | 最终执行结果与状态 |
| :-: | :--- | :--- | :-: | :---: | :--- |
| 1 | `3859773773494485104` | 圣诞老人娃娃公仔毛绒玩具 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 2 | `3860695969553318380` | 软萌大白海豹毛绒玩具 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 3 | `3860701389709770818` | 可爱海豹暖手抱枕毯子 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 4 | `3860697578077290832` | 可爱异瞳猫咪造型毛绒玩偶大抱枕 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 5 | `3860698907503887040` | 创意可爱黄油饼干猫咪毛绒玩偶 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 6 | `3860519925277918039` | 熊喵喵毛绒玩偶 | `0` | 下架放仓库 | ✅ **已下架放仓库**（回读「已下架」确认 `2026/12/28 21:40:00 商家自主下架`） |
| 7 | `3860524241921376291` | 可爱软萌亚系小兔玩偶包挂件 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 8 | `3858482128727704002` | 新款伯尔尼狗狗包（含 JOOKI 捉趣 LOGO） | `0` | 彻底删除 | ✅ **已彻底删除**（`21:40:16` 下架 → `21:40:30` 删入[回收站](https://fxg.jinritemai.com/ffa/g/recycle) → 点击「彻底删除」并确认 → 回收站回读 `found: false`，不可恢复） |

- **回读校验**：刷新 [抖店商品管理（售卖中）](https://fxg.jinritemai.com/ffa/g/list?sov_draft_status=0&sov_goodsType=0) 显示共 **63** 条；上述 8 个 `product_id` 合并检索结果为 `0` 条，清单外商品零触碰。
