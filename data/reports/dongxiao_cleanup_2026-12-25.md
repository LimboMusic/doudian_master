# 抱抱玩具屋 · 动销率体检与滞销商品清理报告（2026-12-25）

> **快捷入口**：[抖店商品管理（售卖中）](https://fxg.jinritemai.com/ffa/g/list?sov_draft_status=0&sov_goodsType=0) · [电商罗盘商品列表](https://compass.jinritemai.com/shop/commodity/product-list) · [工作台查看](http://127.0.0.1:4180/reports?file=dongxiao_cleanup_2026-12-25.md)
> **数据口径**：抖店后台「售卖中」全量 **54 件**商品（2026-12-25 11:10 实时拉取；真实上架天数已采用白名单决策清单校正，剔除重编/重新上架时间干扰） + 电商罗盘近 7 天（`2026/12/18 - 2026/12/24`）全量流量数据 + 电商罗盘近 30 天（`2026/11/25 - 2026/12/24`）全量成交数据 + `抱抱玩具屋_动销记录表.xlsx` 动销单核验（6 条） + `config/shop-rules.json` 体验分风控。
> **执行原则**：本报告为**只读体检与分级建议**，未对任何商品执行下架或删除。**须经您明确确认具体 `product_id` 清单后方可执行。**

---

## 一、全店动销率与分母体检总览

| 核心指标 | 今日当前（12-25） | 12-24 清理前 | 12-24 清理后瞬时 | 健康目标线 | 诊断结论 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **全店在售链接数（分母）** | **54 件** | 71 件 | 48 件 | ≤ 100 件 | 🟢 **远低于 100 件红线**；较 12-24 清理后新增 6 件 12-24 夜间上架新品 |
| **近 30 天有成交在售链接（分子）** | **10 件** | 10 件 | 10 件 | 稳步提升 | 全店近 30 天共 **13 件**出单，另 **3 件已下架**（`3851721981133193619`、`3854199500704972871`、`3852904613447598371`）；注：`3851716294663602256` 芙崽娃衣近 30 天 1 单已全额退款 ¥16.08、净成交 ¥0 |
| **全店近 30 天动销率** | **18.52%**（`10 / 54`） | 14.08%（`10 / 71`） | 20.83%（`10 / 48`） | 保底 ≥ 30% / 优秀 ≥ 40% | 🟠 **高于 10% 不合格线，较昨日清理前提升 +4.44 个百分点**，因夜间补上 6 件新品稀释至 18.52% |
| **近 30 天动销单核验** | **6 条动销单** | 6 条动销单 | 6 条动销单 | 真实自然单驱动 | 6 条飞书动销单均落在 `奶芙小羊`（4 单 ¥276.48）与 `摇尾巴小狗`（2 单 ¥64.00），剔除后二者仍分别有 **105 单** 与 **1 单（¥14.62）** 真实自然成交 |
| **上架 < 3 天新品（红线 7 保护）** | **16 件** | 15 件 | 15 件 | 给足 3 天观察窗 | 🟢 12-22 夜间～12-24 夜间上架，全部严格保护（含 6 件今日 0 天新品） |

### 清理后动销率测算与冲刺 30%+ 路径

- **基础清理（🟠 1 件 + 🔴 1 件 = 共 2 件）**：在售降至 **52 件**，动销率回升至 **19.23%**（`10 / 52`，+0.71 个百分点）。
- **协同版权排雷可选扩展清理（额外 3 件 0 销量高风险 IP 款）**：若一并确认清理未受红线 7 保护的 `3858480380525019528`（Pingu，258 曝光）、`3858654526559093051`（轻松熊拉链，128 曝光）、`3858657743430877344`（轻松熊自嘲熊，8 曝光），在售降至 **49 件**，动销率升至 **20.41%**（`10 / 49`，+1.89 个百分点）；*若再叠加提前人工下架/删除红线 7 内含双 C 商标的 `3861039272832401812`（上架 2 天），在售 48 件、动销率回到 **20.83%***。
- **冲刺 30%+ 的核心抓手**：仅靠继续瘦身分母最多维持在 **~20%～21%**。要真正站稳 **30% 保底线**，必须靠**分子破零**（在 52 件在售基数下新增 **6 个破零链接**即可达 `16 / 52 = 30.77%`）：
  - **重点破零观察款**：`3851619928524325199` 大眼猫咪（160 曝光 / 1.88% CTR，换首图）、`3859213555056378164` 奶白卷毛 wink 小羊（98 曝光 / 2.04% CTR，已备 3 版 3:4 新图待上线）、`3859776442825048082` 苹果解压玩偶（35 曝光 / 5.71% CTR，去圣诞词改新年礼物）、`3861041209820709040` 钩织毛线小羊（上架 2 天黑马 39 曝光 / 12.82% CTR）、`3860523284135281113` 泡芙钥匙扣（CTR 20.00%）、`3860517327015641135` 咕咕鸡（CTR 20.00%）、`3860699225188860142` 发羊财小羊（CTR 20.00%）。

### 附：近 30 天（`2026/11/25 - 2026/12/24`）3 件已下架出单链接与动销单明细核验

- **已下架但仍在近 30 天成交榜单中的 3 件商品**（不计入当前在售分子与分母）：
  - `3851721981133193619`（睡衣派对可爱小猪毛绒玩具，30 单 / 支付 ¥560.41 / 退款 ¥139.74）
  - `3854199500704972871`（捉趣大厨小猪毛绒玩具，3 单 / 支付 ¥17.73 / 退款 ¥35.46）
  - `3852904613447598371`（艾斯德掌心豆袋玩偶，3 单 / 支付 ¥14.36 / 退款 ¥7.18）
- **本地动销台账 6 条记录核验**：
  1. `2026-12-22 14:11` 灶灶｜奶芙小羊 65cm×3｜¥69.12（`6920815811292834885`）
  2. `2026-12-22 19:07` 美汁汁~｜摇尾巴可爱小狗×1｜¥12.80（`6920808213951098555`）
  3. `2026-12-22 19:09` 小周｜摇尾巴可爱小狗×4｜¥51.20（`6920825102314777779`）
  4. `2026-12-22 19:10` 暖阳｜奶芙小羊 65cm×3｜¥69.12（`6920794256668044636`）
  5. `2026-12-23 16:58` 小娜｜奶芙小羊 65cm×3｜¥69.12（`6920840827754131154`）
  6. `2026-12-23 17:21` 小娜｜奶芙小羊 65cm×3｜¥69.12（`6920847304768499249`）

---

## 二、四级分类汇总（54 / 54 零遗漏校验通过）

| 级别 | 数量 | 占比 | 处理策略 |
| :--- | :---: | :---: | :--- |
| 🟢 **白名单保护（绝不动）** | **34 件** | 62.96% | 近 30 天有成交 10 件 + 上架 < 3 天新品 16 件 + 2027 羊年应季布局品 8 件（严格锁死不参与批量清理） |
| 🟡 **待优化观察** | **18 件** | 33.33% | 高曝光/高点击待换首图或调券 5 件（其中 3 件含 IP 高风险可协同清理） + 上架 3～6 天冷启动观察窗 13 件 |
| 🟠 **建议下架放仓库** | **1 件** | 1.85% | 圣诞当日过季 + 白底图驳回 + CTR 2.17% 且 0 成交，建议下架移出分母 |
| 🔴 **建议彻底删除** | **1 件** | 1.85% | 上架满 16 天跨过生死线、7 天 0 点击 0 历史销量 + 实锤含「JOOKI 捉趣」LOGO |

---

## 三、🟢 白名单保护（绝不动）（共 34 件）

> 严格依据 7 条白名单红线锁定。**风控提醒**：`3852331969752990147` 蓝莓小挂件 7 天曝光飙升至 459，但预期偏差型退货推高品退率至 `1.163%`（本店商品体验分风险项），建议补尺寸对比图或由您单独评估是否止血；`3861039272832401812` 上架 2 天但版权排雷提示含 CHANEL 双 C 商标且白底图被驳回，若不打算换图可人工提前删除。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3852901909488861417.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3852901909488861417`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3852901909488861417) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3852901909488861417) | 新款奶芙小羊抱枕睡觉长条毛绒玩具趴趴羊玩偶生日礼物送闺蜜公仔 | 47天 | 1010 / 26 / 2.57% | 109单 (147) | **[红线1+红线5]** 店铺Top1主爆款（近30天109单/¥2,220.99；含12-22~23动销4单¥276.48，余105单为真实大盘成交，绝对保护） |
| 2 | <img src="/api/file?path=assets/cleanup/3852331969752990147.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3852331969752990147`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3852331969752990147) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3852331969752990147) | [蓝莓运]小红书拦霉运蓝莓毛绒公仔玩偶摆件包包挂件钥匙扣挂件 | 50天 | 459 / 15 / 3.27% | 13单 (11) | **[红线1]** 近30天13单/¥24.50（真实自然单，红线1保护）；⚠️体验分高品退预警：7天曝光飙至459，预期偏差型退货推高品退率至1.163%，先补详情页尺寸对比图或由用户单独拍板是否止血下架 |
| 3 | <img src="/api/file?path=assets/cleanup/3849922409146745317.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3849922409146745317`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3849922409146745317) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3849922409146745317) | 多彩毛绒可爱玩偶新款搪胶挂件公仔礼物儿童大耳朵蕾丝圣诞节礼物 | 63天 | 763 / 26 / 3.41% | 5单 (166) | **[红线1+红线5]** 近30天5单/¥29.79（7天763曝光全店Top2，红线1+5保护；⚠️页面提示部分SKU售罄，建议检查库存） |
| 4 | <img src="/api/file?path=assets/cleanup/3859216905273475121.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859216905273475121`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859216905273475121) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859216905273475121) | 2027羊年吉祥物软萌小羊公仔挂件钥匙挂饰闺蜜萌生日元旦圣诞礼物 | 13天 | 451 / 9 / 2.00% | 6单 (8) | **[红线1+红线6]** 近30天6单/¥190.42（7天451曝光，且为2027羊年应季头号救活款，红线1+6保护） |
| 5 | <img src="/api/file?path=assets/cleanup/3808744311554703776.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3808744311554703776`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3808744311554703776) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3808744311554703776) | 小萝卜玩偶正版海底小纵队毛绒公仔玩具娃娃生日礼物送女生 | 285天 | 512 / 11 / 2.15% | 3单 (89) | **[红线1+红线5]** 近30天3单/¥61.20（7天512曝光全店Top3，红线1+5保护；⚠️含海底小纵队IP词，严禁投动销） |
| 6 | <img src="/api/file?path=assets/cleanup/3853829680608182401.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3853829680608182401`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3853829680608182401) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3853829680608182401) | 拉开蛋糕小熊生日快乐毛绒公仔高颜值礼盒情侣女生送闺蜜生日礼物 | 42天 | 47 / 2 / 4.26% | 4单 (4) | **[红线1]** 近30天4单/¥56.17（含12-21真实自然单，红线1保护） |
| 7 | <img src="/api/file?path=assets/cleanup/3851633240733515895.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851633240733515895`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851633240733515895) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851633240733515895) | 摇尾巴可爱小狗拉线吱吱叫毛绒玩具背包玩偶送挂链子组合装礼物 | 53天 | 70 / 5 / 7.14% | 3单 (11) | **[红线1]** 近30天3单/¥78.62（剔除12-22动销2单¥64.00后仍有1单真实自然单¥14.62，且12-24新增带字好评，红线1保护） |
| 8 | <img src="/api/file?path=assets/cleanup/3827034846312661863.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3827034846312661863`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3827034846312661863) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3827034846312661863) | 【福利款】10厘米花娃娃三角洲行动麦晓雯玩偶麦小鼠努努挂件骇爪公 | 186天 | 233 / 16 / 6.87% | 1单 (17) | **[红线1]** 近30天1单/¥16.32（7天233曝光/6.87% CTR，红线1保护；⚠️含三角洲行动IP词注意风险） |
| 9 | <img src="/api/file?path=assets/cleanup/3854002295234757007.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3854002295234757007`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3854002295234757007) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3854002295234757007) | 可爱趴趴狗玩偶小狗娃娃公仔毛绒玩具抱枕女生睡觉生日礼物圣诞节 | 41天 | 28 / 2 / 7.14% | 1单 (1) | **[红线1]** 近30天1单/¥14.01（7天CTR 7.14%，红线1保护） |
| 10 | <img src="/api/file?path=assets/cleanup/3851716294663602256.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851716294663602256`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851716294663602256) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851716294663602256) | 【福利款】fuzozo芙崽娃衣头套帽子蜜蜂衣服可爱手工钩织玩偶配饰娃 | 53天 | 80 / 1 / 1.25% | 1单 (2) | **[红线1]** 近30天有出单记录1单（历史总销2件100%好评，近7天80曝光，红线1保护；⚠️白底图被驳回） |
| 11 | <img src="/api/file?path=assets/cleanup/3861406657783398713.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406657783398713`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406657783398713) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406657783398713) | 可爱哈士奇长条抱枕睡觉玩偶女生夹腿毛绒玩具公仔娃娃生日礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-24夜间新上架（0天，未满3天起量观察窗，红线7保护） |
| 12 | <img src="/api/file?path=assets/cleanup/3861406219621237180.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406219621237180`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406219621237180) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406219621237180) | 西瓜帽猫咪熊猫毛绒玩偶软乎乎治愈公仔抱抱玩具送女生生日礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-24夜间新上架（0天，未满3天起量观察窗，红线7保护） |
| 13 | <img src="/api/file?path=assets/cleanup/3861406213254284031.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406213254284031`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406213254284031) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406213254284031) | 软体大兔子长条抱枕毛绒玩具女生睡觉夹腿玩偶娃娃陪伴生日礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-24夜间新上架（0天，未满3天起量观察窗，红线7保护；⚠️提示部分SKU售罄请核查） |
| 14 | <img src="/api/file?path=assets/cleanup/3861406125274562955.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406125274562955`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406125274562955) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406125274562955) | 2027羊年可爱仿真卷角绵羊公仔毛绒玩具治愈抱枕摆件送闺蜜礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7+红线6]** 12-24夜间新上架且为2027羊年应季品（0天，红线7+6双保护） |
| 15 | <img src="/api/file?path=assets/cleanup/3861405760042959281.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861405760042959281`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861405760042959281) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861405760042959281) | 生日帽蛋糕泰迪熊毛绒玩具搂睡抱枕可爱公仔送女生闺蜜生日礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-24夜间新上架（0天，未满3天起量观察窗，红线7保护） |
| 16 | <img src="/api/file?path=assets/cleanup/3861401177472238354.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861401177472238354`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861401177472238354) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861401177472238354) | 2027羊年吉祥物小羊玩偶毛绒公仔沙发抱枕靠枕新年伴手礼送闺蜜 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7+红线6]** 12-24夜间新上架且为2027羊年应季品（0天，红线7+6双保护） |
| 17 | <img src="/api/file?path=assets/cleanup/3861254633322316141.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861254633322316141`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861254633322316141) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861254633322316141) | 大号猫咪靠枕玩偶长条陪睡毛绒玩具公仔睡觉抱枕女生生日礼物 | 1天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 刚上架1天（未满3天起量观察窗，红线7保护） |
| 18 | <img src="/api/file?path=assets/cleanup/3861219513081135145.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861219513081135145`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861219513081135145) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861219513081135145) | 可爱大眼猫咪毛绒趴趴玩偶公仔团团猫陪伴安抚软萌生日礼物送女生 | 1天 | 1 / 0 / 0.00% | 0单 (0) | **[红线7]** 刚上架1天（未满3天起量观察窗，红线7保护；⚠️提示部分SKU售罄） |
| 19 | <img src="/api/file?path=assets/cleanup/3861219126735405070.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861219126735405070`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861219126735405070) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861219126735405070) | 亚系毛绒玩偶挂件冷帽灰星星兔软萌可爱垂耳兔包包挂饰送女生礼物 | 1天 | 7 / 0 / 0.00% | 0单 (0) | **[红线7]** 刚上架1天（已拿到7曝光，未满3天起量观察窗，红线7保护） |
| 20 | <img src="/api/file?path=assets/cleanup/3861217679289483441.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861217679289483441`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861217679289483441) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861217679289483441) | 变身小兔子公仔挂件可爱草莓兔玩偶创意惊喜礼物送女生闺蜜生日 | 1天 | 2 / 0 / 0.00% | 0单 (0) | **[红线7]** 刚上架1天（已拿到2曝光，未满3天起量观察窗，红线7保护） |
| 21 | <img src="/api/file?path=assets/cleanup/3861217370186056040.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861217370186056040`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861217370186056040) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861217370186056040) | 超软可爱粉色天使翅膀小猪抱枕毛绒玩具治愈睡觉玩偶生日礼物 | 1天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 刚上架1天（未满3天起量观察窗，红线7保护；⚠️提示部分SKU售罄） |
| 22 | <img src="/api/file?path=assets/cleanup/3861041209820709040.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861041209820709040`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861041209820709040) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861041209820709040) | 可爱手工钩织毛线小羊挂件冬季毛绒包挂饰新年小礼物送闺蜜 | 2天 | 39 / 5 / 12.82% | 0单 (0) | **[红线7+红线6]** 刚上架2天黑马新品（近7天39曝光/5点击/CTR 12.82%，未满3天红线7保护） |
| 23 | <img src="/api/file?path=assets/cleanup/3861039272832401812.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861039272832401812`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861039272832401812) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861039272832401812) | 包挂件ob11萝莉气质氛围感少女心毛绒玩偶钥匙扣送朋友闺蜜礼物女 | 2天 | 5 / 1 / 20.00% | 0单 (0) | **[红线7]** 刚上架2天（5曝光/1点击/CTR 20.00%，红线7保护；⚠️白底图被驳回，且12-25版权排查提示含CHANEL双C商标，若不换图可人工提前删除） |
| 24 | <img src="/api/file?path=assets/cleanup/3861040922192117896.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861040922192117896`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861040922192117896) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861040922192117896) | 可爱仿真肉粉小香猪毛绒玩具抱枕丑萌陪睡搞怪公仔送闺蜜礼物 | 2天 | 4 / 1 / 25.00% | 0单 (0) | **[红线7]** 刚上架2天（4曝光/1点击/CTR 25.00%，未满3天红线7保护） |
| 25 | <img src="/api/file?path=assets/cleanup/3861039644430958933.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861039644430958933`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861039644430958933) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861039644430958933) | 可爱长腿苹果抱枕床上靠垫毛绒玩具公仔女生睡觉沙发装饰靠背玩偶 | 2天 | 3 / 0 / 0.00% | 0单 (0) | **[红线7]** 刚上架2天（3曝光，未满3天红线7保护） |
| 26 | <img src="/api/file?path=assets/cleanup/3861038879800951013.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861038879800951013`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861038879800951013) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861038879800951013) | 酒红连帽变身小熊大号毛绒公仔玩偶布娃娃元旦情人节送女友 | 2天 | 2 / 0 / 0.00% | 0单 (0) | **[红线7]** 刚上架2天（2曝光，未满3天红线7保护；⚠️提示部分SKU售罄） |
| 27 | <img src="/api/file?path=assets/cleanup/3860699225188860142.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860699225188860142`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860699225188860142) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860699225188860142) | 2027羊年吉祥物发羊财小羊毛绒公仔礼物新年年会礼品软萌玩偶娃娃 | 5天 | 10 / 2 / 20.00% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（10曝光/2点击/CTR 20.00%），元旦/春节旺季前保留（⚠️部分SKU售罄） |
| 28 | <img src="/api/file?path=assets/cleanup/3860346844647391256.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860346844647391256`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860346844647391256) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860346844647391256) | 站姿铃铛小羊公仔毛绒玩具可爱卷毛绵羊萌趣布偶送女友伴手礼摆件 | 6天 | 9 / 1 / 11.11% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（9曝光/1点击/CTR 11.11%），元旦/春节旺季前保留 |
| 29 | <img src="/api/file?path=assets/cleanup/3859961313434403157.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859961313434403157`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859961313434403157) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859961313434403157) | 2027羊年吉祥物公仔三色布艺羊毛绒玩偶公司年会礼品可定制logo | 8天 | 4 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（4曝光），元旦/春节旺季前保留 |
| 30 | <img src="/api/file?path=assets/cleanup/3859958628895293834.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859958628895293834`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859958628895293834) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859958628895293834) | 2027可爱萌趣小羊玩具礼物羊年吉祥物公仔生肖羊玩偶羊年礼品LOGO | 8天 | 4 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（4曝光），元旦/春节旺季前保留 |
| 31 | <img src="/api/file?path=assets/cleanup/3859959739337278004.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859959739337278004`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859959739337278004) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859959739337278004) | 2027年新款可爱吉祥物微笑小羊毛绒玩具抱枕公仔礼物沙发摆件娃娃 | 9天 | 14 / 2 / 14.29% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（14曝光/2点击/CTR 14.29%），元旦/春节旺季前保留 |
| 32 | <img src="/api/file?path=assets/cleanup/3859960683953258515.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859960683953258515`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859960683953258515) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859960683953258515) | 萌宝小羊年吉祥物公仔礼物小羊玩具生肖羊玩偶儿童布娃娃年会礼品 | 9天 | 4 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（4曝光），元旦/春节旺季前保留 |
| 33 | <img src="/api/file?path=assets/cleanup/3859580905840574582.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859580905840574582`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859580905840574582) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859580905840574582) | 2027羊年吉祥物三色布艺羊公司年会毛绒玩偶公仔礼品圣诞元旦礼物 | 11天 | 5 / 1 / 20.00% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（5曝光/1点击/CTR 20.00%），元旦/春节旺季前保留 |
| 34 | <img src="/api/file?path=assets/cleanup/3859213555056378164.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859213555056378164`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859213555056378164) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859213555056378164) | 新款羊年奶白卷毛wink小羊挂件治愈毛绒玩偶可爱圣诞元旦生日礼物 | 13天 | 98 / 2 / 2.04% | 0单 (0) | **[红线6+红线3]** 2027羊年应季布局品（近7天98曝光/2点击/CTR 2.04%），12-25已生成3版3:4主图优化方案待上线 |

---

## 四、🟡 待优化观察（有曝光待换主图/调券，或 3～6 天冷启动中）（共 18 件）

> 本组默认不参与滞销清理。其中 **3 件 0 销量 IP 高风险款**（`3858480380525019528` Pingu、`3858654526559093051` 轻松熊拉链、`3858657743430877344` 轻松熊自嘲熊）虽符合红线 3/4 流量特征，但已在下方「协同版权排雷可选扩展清理」及拍板方案中单列，供您按风险偏好决定是否一并清理。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3858480380525019528.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858480380525019528`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858480380525019528) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858480380525019528) | 正版Pingu企鹅包包挂件玩具小玩偶公仔钥匙扣装饰背包挂饰女娃娃 | 16天 | 258 / 4 / 1.55% | 0单 (0) | 近7天258曝光（红线3高曝光待优化CTR 1.55%）；⚠️双预警：12-25版权排查实锤PINGU官方正版LOGO高风险+部分SKU售罄，若不留IP款可直接拍板清理 |
| 2 | <img src="/api/file?path=assets/cleanup/3851619928524325199.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851619928524325199`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851619928524325199) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851619928524325199) | 可爱大眼猫咪玩偶毛绒玩具暹罗三花猫公仔治愈解压猫团子摆件娃娃 | 53天 | 160 / 3 / 1.88% | 0单 (1) | 近7天160曝光（红线3高曝光但CTR仅1.88%）、历史有1单100%好评，优先走doudian-main-image换首图/调券 |
| 3 | <img src="/api/file?path=assets/cleanup/3858654526559093051.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858654526559093051`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858654526559093051) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858654526559093051) | 轻松熊拉链款藏礼物书包挂件毛绒玩偶娃娃生日圣诞节礼物送女生 | 16天 | 128 / 9 / 7.03% | 0单 (0) | 近7天128曝光/9点击/CTR 7.03%（红线3达标曝光与点击，待优化转化；⚠️含轻松熊IP高风险，若主动避险可转清理） |
| 4 | <img src="/api/file?path=assets/cleanup/3859776442825048082.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859776442825048082`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859776442825048082) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859776442825048082) | 可爱苹果解压毛绒玩具治愈桌伴玩偶闺蜜生日圣诞平安夜元旦礼物 | 10天 | 35 / 2 / 5.71% | 0单 (0) | 近7天35曝光/2点击/CTR 5.71%（曝光≥30且CTR>5%，建议删除标题中圣诞/平安夜改新年礼物+四步优化） |
| 5 | <img src="/api/file?path=assets/cleanup/3858657743430877344.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858657743430877344`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858657743430877344) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858657743430877344) | 轻松熊自嘲熊玩具公仔可爱鼻孔鸡DIY手作chicawa毛绒玩偶书包挂件 | 16天 | 8 / 2 / 25.00% | 0单 (0) | 近7天8曝光/2点击/CTR 25.00%（红线4高点击款，但上架16天曝光萎缩且含轻松熊/自嘲熊/chiikawa四重IP高风险，建议用户确认是否直接避险清理） |
| 6 | <img src="/api/file?path=assets/cleanup/3860523284135281113.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860523284135281113`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860523284135281113) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860523284135281113) | 可爱呆萌泡芙系列小动物钥匙扣学生娃娃玩偶生日礼物公仔毛绒包包 | 5天 | 5 / 1 / 20.00% | 0单 (0) | 上架5天处于7天冷启动观察窗，且近7天CTR 20.00%≥10%（潜在高点击款，满7天再判定） |
| 7 | <img src="/api/file?path=assets/cleanup/3860517327015641135.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860517327015641135`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860517327015641135) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860517327015641135) | 可爱肥美咕咕鸡圆滚滚小鸡毛绒公仔搞怪玩偶大公鸡元旦生日礼物 | 6天 | 5 / 1 / 20.00% | 0单 (0) | 上架6天处于7天冷启动观察窗，且近7天CTR 20.00%≥10%（潜在高点击款，明日满7天再判定） |
| 8 | <img src="/api/file?path=assets/cleanup/3860524241921376291.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860524241921376291`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860524241921376291) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860524241921376291) | 可爱软萌亚系小兔玩偶包挂件少女心暗黑系小熊公仔送闺蜜生日礼物 | 5天 | 22 / 0 / 0.00% | 0单 (0) | 上架5天处于7天冷启动观察窗（近7天22曝光），满7天再判定 |
| 9 | <img src="/api/file?path=assets/cleanup/3860519925277918039.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860519925277918039`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860519925277918039) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860519925277918039) | 熊喵喵毛绒玩偶软乎乎治愈公仔可爱抱抱玩偶闺蜜元旦生日礼物娃娃 | 5天 | 10 / 0 / 0.00% | 0单 (0) | 上架5天处于7天冷启动观察窗（近7天10曝光），满7天再判定 |
| 10 | <img src="/api/file?path=assets/cleanup/3860698907503887040.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860698907503887040`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860698907503887040) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860698907503887040) | 创意可爱黄油饼干猫咪毛绒玩偶软萌公仔娃娃闺蜜生日礼物送女生 | 5天 | 2 / 0 / 0.00% | 0单 (0) | 上架5天处于7天冷启动观察窗（近7天2曝光；⚠️部分SKU售罄） |
| 11 | <img src="/api/file?path=assets/cleanup/3860701389709770818.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860701389709770818`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860701389709770818) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860701389709770818) | 可爱海豹暖手抱枕毯子三合一办公室午睡枕冬季可插手毛绒靠枕女 | 5天 | 1 / 0 / 0.00% | 0单 (0) | 上架5天处于7天冷启动观察窗（近7天1曝光；冬季暖手属性） |
| 12 | <img src="/api/file?path=assets/cleanup/3860697578077290832.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860697578077290832`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860697578077290832) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860697578077290832) | 可爱异瞳猫咪造型毛绒玩偶大抱枕可夹腿陪睡长条抱枕送女生礼物 | 5天 | 1 / 0 / 0.00% | 0单 (0) | 上架5天处于7天冷启动观察窗（近7天1曝光；⚠️部分SKU售罄） |
| 13 | <img src="/api/file?path=assets/cleanup/3860695969553318380.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860695969553318380`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860695969553318380) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860695969553318380) | 软萌大白海豹毛绒玩具哄睡抱抱公仔睡觉夹腿靠垫送女生生日礼物 | 5天 | 1 / 0 / 0.00% | 0单 (0) | 上架5天处于7天冷启动观察窗（近7天1曝光；⚠️部分SKU售罄） |
| 14 | <img src="/api/file?path=assets/cleanup/3860856118062481817.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856118062481817`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856118062481817) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856118062481817) | 午睡趴枕公仔仿真动物搞怪礼物可爱仿真母鸡毛绒玩偶动物摆件 | 3天 | 7 / 0 / 0.00% | 0单 (0) | 上架刚满3天（昨日2天，今日进入3~6天冷启动观察窗，近7天7曝光） |
| 15 | <img src="/api/file?path=assets/cleanup/3860858879994888197.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860858879994888197`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860858879994888197) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860858879994888197) | 床上侧睡夹腿神器可爱小羊长条抱枕女生睡觉抱睡玩偶拆洗靠枕玩偶 | 3天 | 6 / 0 / 0.00% | 0单 (0) | 上架刚满3天（进入3~6天冷启动观察窗，近7天6曝光） |
| 16 | <img src="/api/file?path=assets/cleanup/3860856635689926990.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856635689926990`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856635689926990) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856635689926990) | 可爱减压超大捏捏抱枕安抚动物玩偶柔软抱枕毛绒玩具送女生礼物 | 3天 | 3 / 0 / 0.00% | 0单 (0) | 上架刚满3天（进入3~6天冷启动观察窗，近7天3曝光） |
| 17 | <img src="/api/file?path=assets/cleanup/3860857183398920452.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860857183398920452`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860857183398920452) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860857183398920452) | 女生睡觉专用卡皮巴拉抱枕水豚吧啦毛绒玩具生日礼物玩偶公仔娃娃 | 3天 | 2 / 0 / 0.00% | 0单 (0) | 上架刚满3天（进入3~6天冷启动观察窗，近7天2曝光；⚠️部分SKU售罄） |
| 18 | <img src="/api/file?path=assets/cleanup/3860856313626100173.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856313626100173`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856313626100173) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856313626100173) | 睡觉陪伴长条抱枕软体大兔子毛绒玩具送女生儿童生日礼物玩偶娃娃 | 3天 | 1 / 0 / 0.00% | 0单 (0) | 上架刚满3天（进入3~6天冷启动观察窗，近7天1曝光；⚠️部分SKU售罄） |

---

## 五、🟠 建议下架放仓库（移出动销率分母，保留链接）（共 1 件）

> 默认动作先「下架放仓库」移出在售分母；若不打算明年圣诞复用，可直接一并彻底删除。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3859773773494485104.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859773773494485104`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859773773494485104) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859773773494485104) | 圣诞老人娃娃公仔毛绒玩具玩偶平安夜儿童圣诞节元旦礼物布娃娃 | 10天 | 46 / 1 / 2.17% | 0单 (0) | 昨日(12-24)已预警圣诞节若仍0成交转淘汰；今日已至12-25圣诞当日，物流已彻底无法在节前送达且白底图被驳回、近7天CTR仅2.17%(<5%)且0成交/0历史销量，建议立即下架放仓库移出分母（若不打算明年复用可直接彻底删除） |

---

## 六、🔴 建议彻底删除（0 销量死链接 / 跨过生死线 / 0 点击）（共 1 件）

> 上架已满 16 天、7 天 0 点击且历史 0 销量，同时版权排雷实锤含「JOOKI 捉趣」LOGO；若您希望用此前已备的 3 版无 Logo 新图重测，可改选下架/换图。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3858482128727704002.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858482128727704002`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858482128727704002) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858482128727704002) | 新款伯尔尼狗狗包卡通新款呆萌公仔包儿童学生收纳双肩包生日礼物 | 16天 | 35 / 0 / 0.00% | 0单 (0) | 上架满16天已跨过14~15天生死线，近7天曝光回落至35且0点击(CTR 0.00%)、历史0销量；同时12-25版权排雷实锤其主图含「JOOKI 捉趣」LOGO属0销量高风险品，建议直接彻底删除清理分母并消雷（若要用此前已备3版无Logo新图重测，可改选下架/换图） |

---

## 七、待用户拍板确认

本次报告为**只读体检**，尚未执行任何下架或删除操作。请回复您希望执行的方案：

- **方案 A（基础滞销清理，稳妥保权重）**：仅清理 **🟠 1 件 + 🔴 1 件（共 2 件）**
  - 下架放仓库：`3859773773494485104`（圣诞老人娃娃，若明年不复用可改彻底删除）
  - 彻底删除：`3858482128727704002`（伯尔尼狗狗包，0 销量 + 0 点击 + JOOKI 捉趣 LOGO）
  - **预期结果**：在售 `54 → 52 件`，近 30 天动销率 `18.52% → 19.23%`
- **方案 B（协同版权排雷扩展清理 · 推荐防侵权）**：在方案 A 基础上，一并清理 **3 件未受红线 7 保护的 0 销量 IP 高风险款**（共 **5 件**）：
  - `3858480380525019528`（Pingu 企鹅，实锤官方 LOGO）
  - `3858654526559093051`（轻松熊拉链款，高风险 IP）
  - `3858657743430877344`（轻松熊自嘲熊，四重 IP 高风险）
  - **预期结果**：在售 `54 → 49 件`，近 30 天动销率 `18.52% → 20.41%`
- **方案 B+（含红线 7 双 C 商标款）**：在方案 B 基础上，再人工提前清理 `3861039272832401812`（上架 2 天、白底图驳回、含 CHANEL 双 C 商标），共 **6 件**
  - **预期结果**：在售 `54 → 48 件`，近 30 天动销率 `18.52% → 20.83%`
- **自定义调整**：请直接指定需要保留、下架或彻底删除的 `product_id` 清单（也可同步明确是否对 `3852331969752990147` 蓝莓小挂件做体验分止血下架）。

确认后我将按白名单红线做二次校验再安全执行，并回读最新在售总数与动销率、同步更新今日经营日志。
