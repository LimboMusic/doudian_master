# 抱抱玩具屋 · 动销率体检与滞销商品清理报告（2026-12-30）

> **快捷入口**：[抖店商品管理（售卖中）](https://fxg.jinritemai.com/ffa/g/list?sov_draft_status=0&sov_goodsType=0) · [电商罗盘商品列表](https://compass.jinritemai.com/shop/commodity/product-list) · [工作台查看](http://127.0.0.1:4180/reports?file=dongxiao_cleanup_2026-12-30.md&category=滞销清理)
> **数据口径**：抖店后台「售卖中」全量 **69 件**商品（2026-12-30 实时拉取；真实上架天数综合罗盘 `lt`、12-28 基线 `+2` 天与抖店 `lt` 取最早真实日期，剔除改图/改价刷新时间干扰） + 电商罗盘近 7 天（`2026/12/23-2026/12/29`，全量 92 条） + 电商罗盘近 30 天（`2026/11/30-2026/12/29`，全量出单商品 **12 件**） + `抱抱玩具屋_动销记录表.xlsx`（10 条记录） + `config/shop-rules.json` 体验分风控 + `copyright_audit_2026-12-25.md` 排雷结果。
> **执行原则**：本报告为**严格只读体检与分级建议**，未对任何商品执行下架或删除。**须经您明确确认具体 `product_id` 清单后方可执行。**

---

## 一、全店动销率与分母体检总览

| 核心指标 | 今日当前（12-30） | 12-28 体检基线 | 较 12-28 变化 | 健康目标线 | 诊断结论 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **全店在售链接数（分母）** | **69 件** | 68 件 | **+1 件** | ≤ 100 件 | 🟢 **低于 100 件红线**；12-28 执行方案 A 下架/删除 8 件后，12-29～30 陆续新上纯白牌新品（含今日凌晨 4 款 91 分纯白牌） |
| **近 30 天有成交在售链接（分子）** | **9 件** | 8 件 | **+1 件** | 稳步提升 | 全店近 30 天共 **12 件**出单（**3 件已下架**）；**`3849922409146745317` 多彩搪胶挂件 12-29 自然破零 1 单（¥8.62）重返榜单！** `3851716294663602256` 芙崽娃衣 1 单仍全额退款 ¥16.08 |
| **全店近 30 天动销率** | **13.04%**（`9 / 69`） | 11.76%（`8 / 68`） | **+1.28%** | 保底 ≥ 30% / 优秀 ≥ 40% | 🟠 **小幅回升但仍远低于 30% 保底线！** 需立即清理底部滞销死链 + 4 件 0 销高危 IP，并集中推进主力潜力款与纯白牌新品破零 |
| **近 30 天动销单核验** | **6 条确认 + 4 待确认** | 6 确认 + 1 待确认 | +3 待确认（badyybb668） | 真实自然单驱动 | 台账共 10 条（`奶芙小羊` 6 单 ¥455.04、`摇尾巴小狗` 4 单 ¥148.80）；扣除全部 10 条后，两者仍分别余 **40 单**与 **1 单（¥14.62）真实自然单** |
| **上架 < 3 天新品（红线 7 保护）** | **12 件** | 14 件 | -2 件 | 给足 3 天观察窗 | 🟢 含 12-30 新发 5 件 + 12-29 新发 1 件 + 12-28 新发 6 件，全部严格保护；12-26 发布 11 件已满 4 天脱离红线 7 |

### 清理后动销率测算与冲刺 30%+ 路径

- **方案 A｜基础滞销清理（🟠 13 件 + 🔴 0 件 = 共 13 件）**：在售降至 **56 件**，动销率回升至 **16.07%**（`9 / 56`，+3.03 个百分点）。
- **方案 B｜协同版权排雷扩展清理（方案 A + 4 件 0 销高危 IP = 共 17 件）**：一并清理 `3858480380525019528`（Pingu，229 曝光）、`3858654526559093051`（轻松熊拉链，132 曝光）、`3858657743430877344`（轻松熊自嘲熊，3 曝光）、`3861039272832401812`（**已满 8 天跨过观察窗**，CHANEL 双 C 暗雷，15 曝光）。在售降至 **52 件**，动销率升至 **17.31%**（`9 / 52`，+4.26 个百分点）。
- **冲刺 30%+ 核心抓手**：单靠清理分母（52 件在售）动销率约 17.3%。要站稳 **30% 保底线**，核心仍在于 **分子破零**（在 52 件基数下只需新增 **7 个破零链接** 即可达 `16 / 52 = 30.77%`）。
  - **重点破零梯队**：`3859213555056378164` 奶白卷毛 wink 小羊（103 曝 / CTR 6.80%）、`3851619928524325199` 大眼猫咪（84 曝 / 历史 1 单，12-29 暴涨空降）、`3861041209820709040` 手工钩织毛线小羊（48 曝 / CTR 10.42%）、`3860699225188860142` 发羊财小羊（15 曝 / CTR 13.33%）、`3859580905840574582` 三色布艺羊（CTR 40.00%）、`3861406125274562955` 仿真卷角绵羊（19 曝，12-29 暴涨），以及今日凌晨新发的 4 款 91 分纯白牌（比格犬 / 肚兜小企鹅 / 小花熊猫 / 睡衣企鹅）。
- **🚨 跨日 P0 经营提醒（来源：2026-12-30 日志）**：
  1. **飞鸽平响逼近红线**：体验分今日总分回升至 **84 分**（商品分 79、**品退率骤降至 `0.870%`** 终结连升 10 日），但飞鸽平均响应达 **`89.325 秒`**（距 90s 红线仅差 `0.675s`），务必立即开启飞鸽智能客服；
  2. **包装破损率继续恶化**：已升至 **`1.4493%`**，暂勿发布乌龟壳 100cm+ 大件（仍稳存草稿箱），主力款联系供应商加厚包装；
  3. **7 折券巡检 & 去圣诞词**：当前在用券为 `7724339362867429695`（凌晨已扩绑至 65 款，营销风险 0）；多款在售标题仍含「圣诞/平安夜」过季词（含昨日自然出单的 `3849922409146745317`），建议批量替换为「元旦/新年/春节」。

### 附：近 30 天（`2026/11/30-2026/12/29`）已下架出单品与动销台账核验

- **已下架但仍在近 30 天成交榜单中的 3 件商品**（不计入当前在售分子与分母）：
  - `3851721981133193619`（睡衣派对可爱小猪毛绒玩具玩偶公仔布娃娃网红生日礼物送女生，21 单 / 成交 ¥561.02 / 退款 ¥108.88 / 净成交 ¥452.14）
  - `3854199500704972871`（捉趣大厨小猪毛绒玩具玩偶公仔布娃娃可爱圣诞节生日礼物送女生，2 单 / 成交 ¥35.46 / 退款 ¥17.73 / 净成交 ¥17.73）
  - `3852904613447598371`（艾斯德掌心豆袋玩偶香氛桌伴玩偶可爱安抚玩偶动物公仔可爱挂件，3 单 / 成交 ¥21.54 / 退款 ¥7.18 / 净成交 ¥14.36）
- **本地动销台账 10 条记录核验**（`data/抱抱玩具屋_动销记录表.xlsx`）：
  1. `2026-12-22 14:11` 飞书·灶灶｜奶芙小羊 65cm×3｜¥69.12（`6920815811292834885`，已完成闭环）
  2. `2026-12-22 19:07` 飞书·美汁汁~｜摇尾巴可爱小狗×1｜¥12.80（`6920808213951098555`，已完成闭环）
  3. `2026-12-22 19:09` 飞书·小周｜摇尾巴可爱小狗×4｜¥51.20（`6920825102314777779`，已签收待跟进）
  4. `2026-12-22 19:10` 飞书·暖阳｜奶芙小羊 65cm×3｜¥69.12（`6920794256668044636`，已完成闭环）
  5. `2026-12-23 16:58` 飞书·小娜｜奶芙小羊 65cm×3｜¥69.12（`6920840827754131154`，已完成闭环）
  6. `2026-12-23 17:21` 飞书·小娜｜奶芙小羊 65cm×3｜¥69.12（`6920847304768499249`，已完成闭环）
  7. `2026-12-26 19:13` **待确认**｜摇尾巴可爱小狗×1｜¥12.80（`6932768406722019246`，12-28 已签收待跟进）
  8. `2026-12-28 22:00` **待确认（badyybb668）**｜摇尾巴可爱小狗×4｜¥72.00（`6920999107922112190`，已揽件）
  9. `2026-12-28 22:16` **待确认（badyybb668）**｜奶芙小羊 95cm×3｜¥89.28（`6921010043695214490`，已揽件）
  10. `2026-12-28 22:58` **待确认（badyybb668）**｜奶芙小羊 95cm×3｜¥89.28（`6932811992793513150`，已揽件）
  - **净自然单核验**：`奶芙小羊` 近 30 天罗盘 46 单（¥1,514.85）− 6 条台账（¥455.04）= **40 单真实自然单（¥1,059.81）**；`摇尾巴可爱小狗` 近 30 天罗盘 5 单（¥163.42）− 4 条台账（¥148.80）= **1 单真实自然单（¥14.62）**，两款均稳居红线 1 保护。

---

## 二、四级分类汇总（69 / 69 零遗漏校验通过）

| 级别 | 数量 | 占比 | 处理策略 |
| :--- | :---: | :---: | :--- |
| 🟢 **白名单保护（绝不动）** | **36 件** | 52.17% | 近 30 天有成交 9 件 + 历史曾出单老品 2 件 + 上架 < 3 天新品 12 件 + 2027 羊年应季布局品 13 件（严格锁死不参与批量清理） |
| 🟡 **待优化观察** | **20 件** | 28.99% | **0 销高危 IP 待拍板清理 4 件（方案 B）** + 高曝光/高 CTR 潜力保护 3 件 + 4～6 天冷启动观察窗 13 件 |
| 🟠 **建议下架放仓库** | **13 件** | 18.84% | 真实上架 7～10 天（跨过 7 天淘汰线）、近 7 天曝光 < 30 且 0 点击/低点击无转化、0 历史销量（其中 4 件部分 SKU 售罄） |
| 🔴 **建议彻底删除** | **0 件** | 0.00% | 本期暂无新增（12-28 实锤 `JOOKI 捉趣` 死链 `3858482128727704002` 已彻底删除；其余高危 IP 先在方案 B 中由您拍板下架或彻底删除） |

---

## 三、🟢 白名单保护（绝不动）（共 36 件）

> 严格依据 7 条白名单红线锁定。**特别风控提醒**：`3852331969752990147` 蓝莓小挂件仍占 590 曝光高流量位，建议尽早补尺寸对比图巩固品退率回落；`3849922409146745317` 多彩搪胶挂件 12-29 自然破零但实收 ¥8.62 / 采购 ¥7.60 扣佣仅净赚 ¥0.59，请尽快复核 SKU 折扣并去圣诞词；`3851716294663602256` 芙崽娃衣全额退款且白底图驳回+含 `fuzozo` 商标词，供您决定是否人工下架。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3852901909488861417.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3852901909488861417`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3852901909488861417) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3852901909488861417) | 新款奶芙小羊抱枕睡觉长条毛绒玩具趴趴羊玩偶生日礼物送闺蜜公仔 | 52天 | 894 / 21 / 2.35% | 46单 (149) | **[红线1+红线5]** 店铺Top1主爆款（近30天46单/¥1,514.85，净成交¥1,464.77，退款¥87.82；扣除台账6单动销¥455.04后仍余**40单真实自然单¥1,059.81**，绝对保护）；⚠️高危IP（标题直写奶芙小羊，与绿光派对投诉同源，需备替代品）；📅已校正上架日(11-08，抖店刷新为12-20) |
| 2 | <img src="/api/file?path=assets/cleanup/3859216905273475121.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859216905273475121`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859216905273475121) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859216905273475121) | 2027羊年吉祥物软萌小羊公仔挂件钥匙挂饰闺蜜萌生日元旦圣诞礼物 | 18天 | 294 / 5 / 1.70% | 6单 (8) | **[红线1+红线6]** 近30天6单/¥257.93（净成交¥257.93，退款¥67.51），真实成交保护；中风险（白色卷毛小羊，留意非绿光派对同源）；⚠️标题含圣诞词建议改新年/元旦；📅已校正上架日(12-13，抖店刷新为12-24) |
| 3 | <img src="/api/file?path=assets/cleanup/3851633240733515895.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851633240733515895`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851633240733515895) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851633240733515895) | 摇尾巴可爱小狗拉线吱吱叫毛绒玩具背包玩偶送挂链子组合装礼物 | 58天 | 73 / 6 / 8.22% | 5单 (16) | **[红线1]** 近30天5单/¥163.42（扣除台账2确认+2待确认共4单动销¥148.80后仍余**1单真实自然单¥14.62**，绝对保护）；📅已校正上架日(11-02，抖店刷新为11-03) |
| 4 | <img src="/api/file?path=assets/cleanup/3853829680608182401.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3853829680608182401`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3853829680608182401) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3853829680608182401) | 拉开蛋糕小熊生日快乐毛绒公仔高颜值礼盒情侣女生送闺蜜生日礼物 | 47天 | 59 / 1 / 1.69% | 4单 (4) | **[红线1]** 近30天4单/¥56.17（净成交¥56.17，退款¥0.00），真实成交保护；中风险（网红创意机关礼盒）；📅已校正上架日(11-13，抖店刷新为11-14) |
| 5 | <img src="/api/file?path=assets/cleanup/3852331969752990147.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3852331969752990147`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3852331969752990147) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3852331969752990147) | [蓝莓运]小红书拦霉运蓝莓毛绒公仔玩偶摆件包包挂件钥匙扣挂件 | 55天 | 590 / 23 / 3.90% | 3单 (11) | **[红线1]** 近30天3单/¥12.50（净¥5.50/退¥7.00，真实自然单）；🚨**全店品退头号风控**（体验分品退今虽骤降至0.870%，仍须补尺寸对比图防反弹）；中风险（网红文创热梗衍生）；📅已校正上架日(11-05，抖店刷新为11-25) |
| 6 | <img src="/api/file?path=assets/cleanup/3808744311554703776.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3808744311554703776`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3808744311554703776) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3808744311554703776) | 小萝卜玩偶正版海底小纵队毛绒公仔玩具娃娃生日礼物送女生 | 290天 | 392 / 9 / 2.30% | 2单 (89) | **[红线1+红线5]** 近30天2单/¥45.05（净成交¥45.05，退款¥0.00），真实成交保护；⚠️高危IP（《海底小纵队》大IP+标正版，严禁动销）；📅已校正上架日(03-16，抖店刷新为03-24) |
| 7 | <img src="/api/file?path=assets/cleanup/3849922409146745317.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3849922409146745317`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3849922409146745317) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3849922409146745317) | 多彩毛绒可爱玩偶新款搪胶挂件公仔礼物儿童大耳朵蕾丝圣诞节礼物 | 68天 | 464 / 18 / 3.88% | 1单 (167) | **[红线1+红线5]** 历史总销167件全店销冠！**12-29自然破零1单（¥8.62）重返近30天榜单**，近7天464曝光Top3（但扣佣净利仅¥0.59，需复核折扣）；⚠️部分SKU售罄；⚠️高危IP（撞脸泡泡玛特Labubu/洛丽兔 + 历史低价高邮违规记录）；⚠️标题含圣诞词建议改新年/元旦；📅已校正上架日(10-23，抖店刷新为11-16) |
| 8 | <img src="/api/file?path=assets/cleanup/3827034846312661863.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3827034846312661863`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3827034846312661863) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3827034846312661863) | 【福利款】10厘米花娃娃三角洲行动麦晓雯玩偶麦小鼠努努挂件骇爪公 | 191天 | 162 / 8 / 4.94% | 1单 (18) | **[红线1]** 近30天1单/¥16.32（净成交¥16.32，退款¥0.00），真实成交保护；⚠️高危IP（《三角洲行动》麦晓雯/骇爪周边，严禁动销）；📅已校正上架日(07-04，抖店刷新为12-26) |
| 9 | <img src="/api/file?path=assets/cleanup/3851716294663602256.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851716294663602256`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851716294663602256) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851716294663602256) | 【福利款】fuzozo芙崽娃衣头套帽子蜜蜂衣服可爱手工钩织玩偶配饰娃 | 58天 | 63 / 3 / 4.76% | 1单 (2) | **[红线1]** 近30天1单/¥16.08（**已全额退款¥16.08**，历史2件好评100%）；白底图驳回+fuzozo商标词，供您确认是否保留；⚠️售卖中 白底图被驳回；⚠️高危商标词（fuzozo芙崽）；📅已校正上架日(11-02，抖店刷新为11-03) |
| 10 | <img src="/api/file?path=assets/cleanup/3859213555056378164.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859213555056378164`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859213555056378164) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859213555056378164) | 新款羊年奶白卷毛wink小羊挂件治愈毛绒玩偶可爱圣诞元旦生日礼物 | 18天 | 103 / 7 / 6.80% | 0单 (0) | **[红线6+红线3]** 2027羊年应季布局品（元旦/春节旺季前保护），近7天103曝光/CTR 6.80%（待优化主图/去圣诞词）；⚠️标题含圣诞词建议改新年/元旦；📅已校正上架日(12-13，抖店刷新为12-25) |
| 11 | <img src="/api/file?path=assets/cleanup/3851619928524325199.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3851619928524325199`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3851619928524325199) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3851619928524325199) | 可爱大眼猫咪玩偶毛绒玩具暹罗三花猫公仔治愈解压猫团子摆件娃娃 | 58天 | 84 / 2 / 2.38% | 0单 (1) | **[红线1/历史曾出单+红线3]** 历史真实出过1单（已滚出近30天窗口）、近7天84曝光/CTR 2.38%，按保守白名单保护，优先换首图/调券冲复购；📅已校正上架日(11-02，抖店刷新为11-03) |
| 12 | <img src="/api/file?path=assets/cleanup/3861041209820709040.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861041209820709040`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861041209820709040) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861041209820709040) | 可爱手工钩织毛线小羊玩具挂件冬季毛绒包挂饰新年小礼物送闺蜜 | 8天 | 48 / 5 / 10.42% | 0单 (0) | **[红线6+红线3+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护），高点击率(CTR 10.42%)潜力款；📅已校正上架日(12-22，抖店刷新为12-26) |
| 13 | <img src="/api/file?path=assets/cleanup/3854002295234757007.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3854002295234757007`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3854002295234757007) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3854002295234757007) | 可爱趴趴狗玩偶小狗娃娃公仔毛绒玩具抱枕女生睡觉生日礼物圣诞节 | 46天 | 39 / 2 / 5.13% | 0单 (1) | **[红线1/历史曾出单+红线3]** 历史真实出过1单（已滚出近30天窗口）、近7天39曝光/CTR 5.13%，按保守白名单保护，优先换首图/调券冲复购；⚠️标题含圣诞词建议改新年/元旦；📅已校正上架日(11-14，抖店刷新为11-15) |
| 14 | <img src="/api/file?path=assets/cleanup/3861406125274562955.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406125274562955`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406125274562955) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406125274562955) | 2027羊年可爱仿真卷角绵羊公仔毛绒玩具治愈抱枕摆件送闺蜜礼物 | 6天 | 19 / 1 / 5.26% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护）；📅已校正上架日(12-24，抖店刷新为12-25) |
| 15 | <img src="/api/file?path=assets/cleanup/3861769554611011883.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861769554611011883`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861769554611011883) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861769554611011883) | 送朋友情侣可爱天使小羊玩偶公仔柔软超萌毛绒玩具女生生日礼物 | 4天 | 15 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护）；📅已校正上架日(12-26，抖店刷新为12-27) |
| 16 | <img src="/api/file?path=assets/cleanup/3860699225188860142.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860699225188860142`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860699225188860142) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860699225188860142) | 2027羊年吉祥物发羊财小羊毛绒公仔礼物新年年会礼品软萌玩偶娃娃 | 10天 | 15 / 2 / 13.33% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护），高点击率(CTR 13.33%)潜力款；⚠️部分SKU售罄；中风险（主图带「官方品质」角标）；📅已校正上架日(12-21，抖店刷新为12-24) |
| 17 | <img src="/api/file?path=assets/cleanup/3859959739337278004.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859959739337278004`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859959739337278004) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859959739337278004) | 2027年新款可爱吉祥物微笑小羊毛绒玩具抱枕公仔礼物沙发摆件娃娃 | 14天 | 15 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护）；📅已校正上架日(12-18，抖店刷新为12-19) |
| 18 | <img src="/api/file?path=assets/cleanup/3860346844647391256.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860346844647391256`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860346844647391256) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860346844647391256) | 站姿铃铛小羊公仔毛绒玩具可爱卷毛绵羊萌趣布偶送女友伴手礼摆件 | 11天 | 11 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护）；📅已校正上架日(12-20，抖店刷新为12-21) |
| 19 | <img src="/api/file?path=assets/cleanup/3859958628895293834.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859958628895293834`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859958628895293834) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859958628895293834) | 2027可爱萌趣小羊玩具礼物羊年吉祥物公仔生肖羊玩偶羊年礼品LOGO | 13天 | 11 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护）；📅已校正上架日(12-18，抖店刷新为12-21) |
| 20 | <img src="/api/file?path=assets/cleanup/3861401177472238354.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861401177472238354`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861401177472238354) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861401177472238354) | 2027羊年吉祥物小羊玩偶毛绒公仔沙发抱枕靠枕新年伴手礼送闺蜜 | 6天 | 8 / 1 / 12.50% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护），高点击率(CTR 12.50%)潜力款；📅已校正上架日(12-24，抖店刷新为12-25) |
| 21 | <img src="/api/file?path=assets/cleanup/3862161328743514227.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862161328743514227`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862161328743514227) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862161328743514227) | 超萌海豹小雪人毛绒围脖可爱公仔钥匙扣包包挂饰少女心礼物新款 | 2天 | 6 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-28发布(2天)，未满3天起量观察窗；📅已校正上架日(12-28，抖店刷新为12-29) |
| 22 | <img src="/api/file?path=assets/cleanup/3862160663115857993.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862160663115857993`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862160663115857993) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862160663115857993) | 压床娃娃一对结婚婚礼新款高档婚房新娘礼物陪嫁婚庆囍字福娃 | 2天 | 6 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-28发布(2天)，未满3天起量观察窗；📅已校正上架日(12-28，抖店刷新为12-29) |
| 23 | <img src="/api/file?path=assets/cleanup/3859960683953258515.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859960683953258515`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859960683953258515) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859960683953258515) | 萌宝小羊年吉祥物公仔礼物小羊玩具生肖羊玩偶儿童布娃娃年会礼品 | 14天 | 6 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护）；中风险（主图带营销角标）；📅已校正上架日(12-19，抖店刷新为12-22) |
| 24 | <img src="/api/file?path=assets/cleanup/3859580905840574582.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859580905840574582`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859580905840574582) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859580905840574582) | 2027羊年吉祥物三色布艺羊公司年会毛绒玩偶公仔礼品圣诞元旦礼物 | 16天 | 5 / 2 / 40.00% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护），高点击率(CTR 40.00%)潜力款；⚠️标题含圣诞词建议改新年/元旦；📅已校正上架日(12-15，抖店刷新为12-16) |
| 25 | <img src="/api/file?path=assets/cleanup/3859961313434403157.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859961313434403157`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859961313434403157) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859961313434403157) | 2027羊年吉祥物公仔三色布艺羊毛绒玩偶公司年会礼品可定制logo | 13天 | 4 / 1 / 25.00% | 0单 (0) | **[红线6+红线4]** 2027羊年应季布局品（元旦/春节旺季前保护），高点击率(CTR 25.00%)潜力款；📅已校正上架日(12-18，抖店刷新为12-19) |
| 26 | <img src="/api/file?path=assets/cleanup/3861993099119166354.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861993099119166354`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861993099119166354) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861993099119166354) | 软体大兔子毛绒玩具长条抱枕可拆洗独立内胆睡觉陪伴女生礼物 | 2天 | 3 / 1 / 33.33% | 0单 (0) | **[红线7]** 12-28发布(2天)，未满3天起量观察窗；📅已校正上架日(12-28，抖店刷新为12-29) |
| 27 | <img src="/api/file?path=assets/cleanup/3862141623299342362.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862141623299342362`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862141623299342362) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862141623299342362) | 可爱抱心兔兔毛绒玩具呆萌奶瓶兔公仔羽绒棉抱枕新年送女生礼物 | 2天 | 3 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-28发布(2天)，未满3天起量观察窗；📅已校正上架日(12-28，抖店刷新为12-29) |
| 28 | <img src="/api/file?path=assets/cleanup/3861749241462521948.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861749241462521948`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861749241462521948) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861749241462521948) | 送女生闺蜜生日礼物可爱睡帽小羊玩偶公仔超萌娃娃情侣陪伴舒心 | 4天 | 3 / 0 / 0.00% | 0单 (0) | **[红线6]** 2027羊年应季布局品（元旦/春节旺季前保护）；📅已校正上架日(12-26，抖店刷新为12-27) |
| 29 | <img src="/api/file?path=assets/cleanup/3862177093236424916.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862177093236424916`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862177093236424916) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862177093236424916) | 可爱补丁小猪安抚陪睡毛绒公仔玩偶送闺蜜女友生日礼物 | 1天 | 2 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-29发布(1天)，未满3天起量观察窗；📅已校正上架日(12-29，抖店刷新为12-30) |
| 30 | <img src="/api/file?path=assets/cleanup/3862160570765672488.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862160570765672488`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862160570765672488) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862160570765672488) | 可爱纽扣小兔玩偶毛绒玩具补丁兔公仔软萌陪伴娃娃送女生礼物 | 2天 | 2 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-28发布(2天)，未满3天起量观察窗；📅已校正上架日(12-28，抖店刷新为12-29) |
| 31 | <img src="/api/file?path=assets/cleanup/3862382427016135119.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862382427016135119`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862382427016135119) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862382427016135119) | 睡衣企鹅陪睡搭子抱枕毛绒玩偶可爱睡帽星星公仔送女生生日礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-30凌晨新发布纯白牌（91分，已绑7折券），未满3天起量观察窗 |
| 32 | <img src="/api/file?path=assets/cleanup/3862383728491889231.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862383728491889231`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862383728491889231) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862383728491889231) | 超萌小花熊猫背苹果毛绒公仔30cm治愈水果玩偶送女生生日礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-30凌晨新发布纯白牌（91分，已绑7折券），未满3天起量观察窗 |
| 33 | <img src="/api/file?path=assets/cleanup/3862383404272190084.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862383404272190084`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862383404272190084) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862383404272190084) | 可爱肚兜小企鹅毛绒玩偶睡觉抱枕大号公仔送闺蜜女生生日礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-30凌晨新发布纯白牌（91分，已绑7折券），未满3天起量观察窗 |
| 34 | <img src="/api/file?path=assets/cleanup/3862382712832786794.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862382712832786794`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862382712832786794) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862382712832786794) | 邪恶搞怪比格犬毛绒公仔40厘米可爱玩偶抱枕送闺蜜女生生日礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-30凌晨新发布纯白牌（91分，已绑7折券），未满3天起量观察窗 |
| 35 | <img src="/api/file?path=assets/cleanup/3862175478513271682.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862175478513271682`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862175478513271682) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862175478513271682) | 圆滚滚解压豆袋小猪软萌团子毛绒公仔包包挂件送闺蜜女友礼物 | 0天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7]** 12-30新发布(0天)，未满3天起量观察窗 |
| 36 | <img src="/api/file?path=assets/cleanup/3862131813820531095.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3862131813820531095`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3862131813820531095) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3862131813820531095) | 可爱圆柱卷毛小羊长条抱枕独立内胆可拆洗夹腿抱睡玩偶女生礼物 | 2天 | 0 / 0 / 0.00% | 0单 (0) | **[红线7+红线6]** 12-28发布(2天)，未满3天起量观察窗 |

---

## 四、🟡 待优化观察（有曝光/高点击待优化、4～6 天冷启动，或高危 IP 待拍板）（共 20 件）

> 本组默认不参与基础滞销清理。其中 **前 4 件均为 0 销量极高危 IP**（`3858480380525019528` Pingu、`3858654526559093051` 轻松熊拉链、`3858657743430877344` 轻松熊自嘲熊、`3861039272832401812` **已满 8 天 CHANEL 双 C 暗雷**）在方案 B 中单列，强烈建议拍板一并清理消雷。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3858480380525019528.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858480380525019528`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858480380525019528) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858480380525019528) | 正版Pingu企鹅包包挂件玩具小玩偶公仔钥匙扣装饰背包挂饰女娃娃 | 21天 | 229 / 8 / 3.49% | 0单 (0) | 近7天229曝光/8点击/CTR 3.49%（高曝光但0销）；⚠️部分SKU售罄；⚠️极高危国际IP（美泰Pingu企鹅公仔官方正版LOGO，严禁动销）；📅已校正上架日(12-09，抖店刷新为12-12) — **强烈建议拍板转方案B立即清理（0销强维权美泰IP，严禁动销）** |
| 2 | <img src="/api/file?path=assets/cleanup/3858654526559093051.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858654526559093051`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858654526559093051) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858654526559093051) | 轻松熊拉链款藏礼物书包挂件毛绒玩偶娃娃生日圣诞节礼物送女生 | 21天 | 132 / 6 / 4.55% | 0单 (0) | 近7天132曝光/6点击/CTR 4.55%（高曝光但0销）；⚠️极高危国际IP（San-X轻松熊Rilakkuma背面拉链款，严禁动销）；⚠️标题含圣诞词建议改新年/元旦；📅已校正上架日(12-09，抖店刷新为12-10) — **强烈建议拍板转方案B立即清理（0销国际大IP，严禁动销）** |
| 3 | <img src="/api/file?path=assets/cleanup/3861039272832401812.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861039272832401812`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861039272832401812) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861039272832401812) | 包挂件ob11萝莉气质氛围感少女心毛绒玩偶钥匙扣送朋友闺蜜礼物女 | 8天 | 15 / 1 / 6.67% | 0单 (0) | 上架已满8天（跨过7天观察窗），近7天15曝光/1点击/CTR 6.67%；⚠️售卖中 白底图被驳回；⚠️极高危视觉暗雷（主图斜挎包印CHANEL双C商标）；📅已校正上架日(12-22，抖店刷新为12-23) — **⚠️强烈建议拍板转方案B立即清理（0销CHANEL双C商标暗雷+白底图驳回）** |
| 4 | <img src="/api/file?path=assets/cleanup/3858657743430877344.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3858657743430877344`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3858657743430877344) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3858657743430877344) | 轻松熊自嘲熊玩具公仔可爱鼻孔鸡DIY手作chicawa毛绒玩偶书包挂件 | 21天 | 3 / 1 / 33.33% | 0单 (0) | 上架21天，近7天仅3曝光/1点击(CTR 33.33%红线4高点击)；⚠️极高危四重IP（轻松熊+自嘲熊+鼻孔鸡+chiikawa）；📅已校正上架日(12-09，抖店刷新为12-22) — **强烈建议拍板转方案B立即清理（0销四重IP极高危）** |
| 5 | <img src="/api/file?path=assets/cleanup/3859776442825048082.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3859776442825048082`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3859776442825048082) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3859776442825048082) | 可爱苹果解压毛绒玩具治愈桌伴玩偶闺蜜生日圣诞平安夜元旦礼物 | 15天 | 36 / 1 / 2.78% | 0单 (0) | 近7天36曝光/1点击/CTR 2.78%（红线3：曝光≥30待优化首图/去圣诞词改新年+观察）；⚠️标题含圣诞词建议改新年/元旦；📅已校正上架日(12-16，抖店刷新为12-17) |
| 6 | <img src="/api/file?path=assets/cleanup/3861570212293902769.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861570212293902769`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861570212293902769) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861570212293902769) | 猪猪苹果布娃娃圣诞礼物毛绒玩具卧室摆件公仔送女生闺蜜新年礼物 | 4天 | 11 / 1 / 9.09% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天11曝光/1点击），满7天再判定；⚠️标题含圣诞词建议改新年/元旦；📅已校正上架日(12-26，抖店刷新为12-29) |
| 7 | <img src="/api/file?path=assets/cleanup/3861217370186056040.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861217370186056040`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861217370186056040) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861217370186056040) | 超软可爱粉色天使翅膀小猪抱枕女毛绒玩具治愈睡觉玩偶生日礼物 | 7天 | 9 / 1 / 11.11% | 0单 (0) | 上架已满7天，但近7天CTR达**11.11%**（≥10%命中红线4高点击保护），暂留观察换图/调券，切勿误删；⚠️部分SKU售罄；📅已校正上架日(12-23，抖店刷新为12-27) |
| 8 | <img src="/api/file?path=assets/cleanup/3861570235966555038.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861570235966555038`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861570235966555038) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861570235966555038) | 二合一翻转熊猫小浣熊变形玩偶大号40cm公仔趣味定制生日礼物 | 4天 | 9 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天9曝光/0点击），满7天再判定；📅已校正上架日(12-26，抖店刷新为12-29) |
| 9 | <img src="/api/file?path=assets/cleanup/3861569555063243699.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861569555063243699`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861569555063243699) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861569555063243699) | 情侣礼服可爱西高地小狗毛绒玩偶玩具领带头纱公仔婚庆情人节礼物 | 4天 | 8 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天8曝光/0点击），满7天再判定；📅已校正上架日(12-26，抖店刷新为12-29) |
| 10 | <img src="/api/file?path=assets/cleanup/3861768657155785392.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861768657155785392`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861768657155785392) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861768657155785392) | 女孩床上夹腿玩偶可爱长条趴狗公仔毛绒玩具可拆洗内胆陪睡觉抱枕 | 4天 | 7 / 1 / 14.29% | 0单 (0) | 上架已满4天，但近7天CTR达**14.29%**（≥10%命中红线4高点击保护），暂留观察换图/调券，切勿误删；📅已校正上架日(12-26，抖店刷新为12-27) |
| 11 | <img src="/api/file?path=assets/cleanup/3860517327015641135.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860517327015641135`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860517327015641135) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860517327015641135) | 可爱肥美咕咕鸡圆滚滚小鸡毛绒公仔搞怪玩偶大公鸡元旦生日礼物 | 11天 | 6 / 1 / 16.67% | 0单 (0) | 上架已满11天，但近7天CTR达**16.67%**（≥10%命中红线4高点击保护），暂留观察换图/调券，切勿误删；📅已校正上架日(12-20，抖店刷新为12-22) |
| 12 | <img src="/api/file?path=assets/cleanup/3861767731313509304.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861767731313509304`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861767731313509304) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861767731313509304) | 送闺蜜女生生日礼物毛绒可换衣鲨鱼变装小熊娃娃公仔玩偶元旦礼物 | 4天 | 6 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天6曝光/0点击），满7天再判定；📅已校正上架日(12-26，抖店刷新为12-27) |
| 13 | <img src="/api/file?path=assets/cleanup/3861571208826978675.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861571208826978675`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861571208826978675) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861571208826978675) | 卷毛可爱炸毛小黄鸭鸭子公仔玩偶丑萌搞怪毛绒玩具送女生新年礼物 | 4天 | 5 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天5曝光/0点击），满7天再判定；📅已校正上架日(12-26，抖店刷新为12-29) |
| 14 | <img src="/api/file?path=assets/cleanup/3861749275973255786.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861749275973255786`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861749275973255786) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861749275973255786) | 女生生日礼物可爱蛋壳鸡公仔玩偶抱枕睡觉床头毛绒玩具送闺蜜 | 4天 | 4 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天4曝光/0点击），满7天再判定；📅已校正上架日(12-26，抖店刷新为12-30) |
| 15 | <img src="/api/file?path=assets/cleanup/3861578267605729770.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861578267605729770`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861578267605729770) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861578267605729770) | 可爱腮红大尾巴小狐狸毛绒玩偶玩具公仔蓬松抱枕女生生日礼物治愈 | 4天 | 4 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天4曝光/0点击），满7天再判定；📅已校正上架日(12-26，抖店刷新为12-29) |
| 16 | <img src="/api/file?path=assets/cleanup/3861406219621237180.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406219621237180`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406219621237180) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406219621237180) | 西瓜帽猫咪熊猫毛绒玩偶软乎乎治愈公仔抱抱玩具送女生生日礼物 | 6天 | 4 / 0 / 0.00% | 0单 (0) | 上架6天处于3～6天冷启动观察窗（近7天4曝光/0点击），满7天再判定；📅已校正上架日(12-24，抖店刷新为12-25) |
| 17 | <img src="/api/file?path=assets/cleanup/3861405760042959281.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861405760042959281`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861405760042959281) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861405760042959281) | 生日帽蛋糕泰迪熊毛绒玩具搂睡抱枕可爱公仔送女生闺蜜生日礼物 | 6天 | 3 / 0 / 0.00% | 0单 (0) | 上架6天处于3～6天冷启动观察窗（近7天3曝光/0点击），满7天再判定；📅已校正上架日(12-24，抖店刷新为12-25) |
| 18 | <img src="/api/file?path=assets/cleanup/3861406213254284031.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406213254284031`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406213254284031) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406213254284031) | 软体大兔子长条抱枕毛绒玩具女生睡觉夹腿玩偶娃娃陪伴生日礼物 | 6天 | 2 / 0 / 0.00% | 0单 (0) | 上架6天处于3～6天冷启动观察窗（近7天2曝光/0点击），满7天再判定；⚠️部分SKU售罄；📅已校正上架日(12-24，抖店刷新为12-25) |
| 19 | <img src="/api/file?path=assets/cleanup/3861571790685995224.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861571790685995224`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861571790685995224) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861571790685995224) | 长条陪睡大号黄油猫咪抱枕玩偶毛绒玩具床上靠枕送女生生日礼物 | 4天 | 1 / 0 / 0.00% | 0单 (0) | 上架4天处于3～6天冷启动观察窗（近7天1曝光/0点击），满7天再判定；📅已校正上架日(12-26，抖店刷新为12-29) |
| 20 | <img src="/api/file?path=assets/cleanup/3861406657783398713.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861406657783398713`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861406657783398713) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861406657783398713) | 可爱哈士奇长条抱枕睡觉玩偶女生夹腿毛绒玩具公仔娃娃生日礼物 | 5天 | 0 / 0 / 0.00% | 0单 (0) | 上架5天处于3～6天冷启动观察窗（近7天0曝光/0点击），满7天再判定 |

---

## 五、🟠 建议下架放仓库（移出动销率分母，保留链接）（共 13 件）

> 默认动作先「下架放仓库」移出在售分母（动销率立刻回升）；确认不复用或部分 SKU 售罄无备源的，也可改选彻底删除。**注**：`3860858879994888197`（侧睡夹腿小羊长条抱枕）属疑似奶芙小羊剥离词替换款（非 2027 羊年吉祥物），请一并复核。

| # | 商品图 | 商品 ID & 直达链接 | 商品标题 | 真实上架天数 | 近7天曝光 / 点击 / CTR | 近30天单量 (历史总销) | 判定理由 / 风险提示 |
| :-: | :-: | :--- | :--- | :-: | :---: | :---: | :--- |
| 1 | <img src="/api/file?path=assets/cleanup/3861254633322316141.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861254633322316141`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861254633322316141) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861254633322316141) | 大号猫咪靠枕小猫玩偶长条陪睡毛绒玩具公仔睡觉抱枕女生生日礼物 | 7天 | 6 / 0 / 0.00% | 0单 (0) | 上架满7天（跨过7天淘汰线），近7天曝光仅6(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；📅已校正上架日(12-23，抖店刷新为12-27) |
| 2 | <img src="/api/file?path=assets/cleanup/3861217679289483441.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861217679289483441`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861217679289483441) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861217679289483441) | 变身小兔子公仔挂件可爱草莓兔玩偶创意惊喜礼物送女生闺蜜生日 | 7天 | 6 / 0 / 0.00% | 0单 (0) | 上架满7天（跨过7天淘汰线），近7天曝光仅6(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；中风险（主图带「兔小果系列」字样）；📅已校正上架日(12-23，抖店刷新为12-24) |
| 3 | <img src="/api/file?path=assets/cleanup/3861219513081135145.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861219513081135145`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861219513081135145) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861219513081135145) | 可爱大眼猫咪毛绒趴趴玩偶公仔团团猫陪伴安抚软萌生日礼物送女生 | 7天 | 11 / 0 / 0.00% | 0单 (0) | 上架满7天（跨过7天淘汰线），近7天曝光仅11(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；⚠️部分SKU售罄；📅已校正上架日(12-23，抖店刷新为12-24) |
| 4 | <img src="/api/file?path=assets/cleanup/3861219126735405070.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861219126735405070`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861219126735405070) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861219126735405070) | 亚系毛绒玩偶挂件冷帽灰星星兔软萌可爱垂耳兔包包挂饰送女生礼物 | 7天 | 23 / 0 / 0.00% | 0单 (0) | 上架满7天（跨过7天淘汰线），近7天曝光仅23(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；中风险（垂耳兔轮廓略近Jellycat，留意后图无标）；📅已校正上架日(12-23，抖店刷新为12-24) |
| 5 | <img src="/api/file?path=assets/cleanup/3860856313626100173.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856313626100173`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856313626100173) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856313626100173) | 睡觉陪伴长条抱枕软体大兔子毛绒玩具送女生儿童生日礼物玩偶娃娃 | 8天 | 1 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅1(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；⚠️部分SKU售罄 |
| 6 | <img src="/api/file?path=assets/cleanup/3860856635689926990.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856635689926990`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856635689926990) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856635689926990) | 可爱减压超大捏捏抱枕安抚动物玩偶柔软抱枕毛绒玩具送女生礼物 | 8天 | 3 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅3(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母 |
| 7 | <img src="/api/file?path=assets/cleanup/3860857183398920452.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860857183398920452`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860857183398920452) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860857183398920452) | 女生睡觉专用卡皮巴拉抱枕水豚吧啦毛绒玩具生日礼物玩偶公仔娃娃 | 8天 | 4 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅4(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；⚠️部分SKU售罄；中风险（头顶橘子水豚，避开水豚噜噜词） |
| 8 | <img src="/api/file?path=assets/cleanup/3860858879994888197.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860858879994888197`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860858879994888197) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860858879994888197) | 床上侧睡夹腿神器可爱小羊长条抱枕女生睡觉抱睡玩偶拆洗靠枕玩偶 | 8天 | 5 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅5(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；中风险（疑似奶芙小羊剥离词替换款，重点核源） |
| 9 | <img src="/api/file?path=assets/cleanup/3860856118062481817.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860856118062481817`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860856118062481817) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860856118062481817) | 午睡趴枕抱枕公仔仿真动物搞怪礼物可爱仿真母鸡毛绒玩偶动物摆件 | 8天 | 6 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅6(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；📅已校正上架日(12-22，抖店刷新为12-29) |
| 10 | <img src="/api/file?path=assets/cleanup/3861039644430958933.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861039644430958933`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861039644430958933) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861039644430958933) | 可爱长腿苹果抱枕床上靠垫毛绒玩具公仔女生睡觉沙发装饰靠背玩偶 | 8天 | 10 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅10(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；中风险（笑脸水果细长腿略近Jellycat风格）；📅已校正上架日(12-22，抖店刷新为12-23) |
| 11 | <img src="/api/file?path=assets/cleanup/3861038879800951013.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861038879800951013`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861038879800951013) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861038879800951013) | 酒红连帽变身小熊大号毛绒公仔可爱玩偶布娃娃元旦情人节送女友 | 8天 | 13 / 0 / 0.00% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光仅13(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；⚠️部分SKU售罄；📅已校正上架日(12-22，抖店刷新为12-26) |
| 12 | <img src="/api/file?path=assets/cleanup/3861040922192117896.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3861040922192117896`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3861040922192117896) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3861040922192117896) | 可爱仿真肉粉小香猪玩偶毛绒玩具抱枕丑萌陪睡搞怪公仔送闺蜜礼物 | 8天 | 18 / 1 / 5.56% | 0单 (0) | 上架满8天（跨过7天淘汰线），近7天曝光18(<30)、1点击/CTR 5.56%(<10%)且0转化0历史销量；建议先下架放仓库移出分母；📅已校正上架日(12-22，抖店刷新为12-26) |
| 13 | <img src="/api/file?path=assets/cleanup/3860523284135281113.jpg" width="56" height="56" style="border-radius:6px;object-fit:cover;" /> | `3860523284135281113`<br/>[编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=3860523284135281113) · [罗盘](https://compass.jinritemai.com/shop/product-detail?product_id=3860523284135281113) | 可爱呆萌泡芙系列小动物钥匙扣学生娃娃玩偶生日礼物公仔毛绒包包 | 10天 | 8 / 0 / 0.00% | 0单 (0) | 上架满10天（跨过7天淘汰线），近7天曝光仅8(<30)、0点击0转化0历史销量；建议先下架放仓库移出分母；📅已校正上架日(12-20，抖店刷新为12-22) |

---

## 六、🔴 建议彻底删除（0 销量死链接 / 跨过生死线 / 0 点击）（共 0 件）

> 本期**暂无新增**建议直接彻底删除的普通商品（12-28 实锤含「JOOKI 捉趣」LOGO 的 `3858482128727704002` 已彻底删除；上述 4 件 0 销高危 IP 在方案 B 中供您拍板选择「下架放仓库」或「彻底删除」）。

---

## 七、待用户拍板确认

本次报告为**只读体检**，尚未执行任何下架或删除操作。请回复您希望执行的方案：

- **方案 A（基础滞销清理，稳妥保权重）**：下架放仓库 **🟠 13 件**（共 13 件）
    - `3861254633322316141`（大号猫咪靠枕小猫玩偶长条陪睡毛绒玩具公仔睡觉，7天 / 6曝 / 0点）
    - `3861217679289483441`（变身小兔子公仔挂件可爱草莓兔玩偶创意惊喜礼物，7天 / 6曝 / 0点）
    - `3861219513081135145`（可爱大眼猫咪毛绒趴趴玩偶公仔团团猫陪伴安抚软，7天 / 11曝 / 0点）
    - `3861219126735405070`（亚系毛绒玩偶挂件冷帽灰星星兔软萌可爱垂耳兔包，7天 / 23曝 / 0点）
    - `3860856313626100173`（睡觉陪伴长条抱枕软体大兔子毛绒玩具送女生儿童，8天 / 1曝 / 0点）
    - `3860856635689926990`（可爱减压超大捏捏抱枕安抚动物玩偶柔软抱枕毛绒，8天 / 3曝 / 0点）
    - `3860857183398920452`（女生睡觉专用卡皮巴拉抱枕水豚吧啦毛绒玩具生日，8天 / 4曝 / 0点）
    - `3860858879994888197`（床上侧睡夹腿神器可爱小羊长条抱枕女生睡觉抱睡，8天 / 5曝 / 0点）
    - `3860856118062481817`（午睡趴枕抱枕公仔仿真动物搞怪礼物可爱仿真母鸡，8天 / 6曝 / 0点）
    - `3861039644430958933`（可爱长腿苹果抱枕床上靠垫毛绒玩具公仔女生睡觉，8天 / 10曝 / 0点）
    - `3861038879800951013`（酒红连帽变身小熊大号毛绒公仔可爱玩偶布娃娃元，8天 / 13曝 / 0点）
    - `3861040922192117896`（可爱仿真肉粉小香猪玩偶毛绒玩具抱枕丑萌陪睡搞，8天 / 18曝 / 1点）
    - `3860523284135281113`（可爱呆萌泡芙系列小动物钥匙扣学生娃娃玩偶生日，10天 / 8曝 / 0点）
  - **预期结果**：在售 `69 → 56 件`，近 30 天动销率 **`13.04% → 16.07%`**（+3.03%）
- **方案 B（协同版权排雷扩展清理 · 强烈推荐防侵权）**：在方案 A 基础上，一并下架/删除 **4 件 0 销量高危 IP 款（共 17 件）**：
  - `3858480380525019528`（正版Pingu企鹅包包挂件玩具小玩偶公仔，21天 / 229曝 / 8点 / 极高危国际IP（美泰Pingu企鹅公仔官方正版LOGO，严禁动销））
  - `3858654526559093051`（轻松熊拉链款藏礼物书包挂件毛绒玩偶娃娃生，21天 / 132曝 / 6点 / 极高危国际IP（San-X轻松熊Rilakkuma背面拉链款，严禁动销））
  - `3861039272832401812`（包挂件ob11萝莉气质氛围感少女心毛绒玩，8天 / 15曝 / 1点 / 极高危视觉暗雷（主图斜挎包印CHANEL双C商标））
  - `3858657743430877344`（轻松熊自嘲熊玩具公仔可爱鼻孔鸡DIY手作，21天 / 3曝 / 1点 / 极高危四重IP（轻松熊+自嘲熊+鼻孔鸡+chiikawa））
  - **预期结果**：在售 `69 → 52 件`，近 30 天动销率 **`13.04% → 17.31%`**（+4.26%）
- **自定义调整**：请直接指定需要保留、下架或彻底删除的 `product_id` 清单（也可一并明确是否单独清理全退+白底图驳回+高危词的 `3851716294663602256` 芙崽娃衣）。

确认后我将按白名单红线做二次校验再安全执行，并回读最新在售总数与动销率、同步更新今日经营日志。

---

## 八、方案 B 执行回执

- **执行时间**：`2026-12-30 16:45 ~ 16:54`（北京时间，通过已登录抖店后台内置浏览器安全执行）
- **二次安全校验**：17 件目标商品（🟠 13 件滞销品 + 4 件 0 销量高危 IP）操作前均按精确 `product_id` 检索，实时核验历史总销量全部严格为 **`0`**，未触发任何跳过或误伤，白名单外商品零触碰。
- **执行策略**：遵循「默认先下架放仓库，不贸然彻底删除」红线，**全量 17 件均仅执行「下架放仓库」**（未执行不可逆删除；若需对 4 件高危 IP 彻底删除，可后续由用户明确指示再从回收站清空）。
- **在售数与动销率前后对比**：
  - **执行前实时在售数**：**`69` 件**，近 30 天动销率 **`13.04%`**（`9 / 69`）
  - **执行后回读在售数**：**`52` 件**（精确减少 `17` 件；17 个 ID 在「售卖中」Tab 合并回读剩余 **`0` 条**）
  - **最新预估近 30 天动销率**：**`17.31%`**（`9 / 52`，即时回升 **`+4.26` 个百分点**；冲刺 30% 保底线缺口缩小至新增 7 个破零链接）

| # | 商品 ID | 商品标题（简称） | 类型 | 执行前实时销量 | 计划动作 | 最终执行结果与状态 |
| :-: | :--- | :--- | :---: | :-: | :---: | :--- |
| 1 | `3861254633322316141` | 大号猫咪靠枕小猫玩偶长条陪睡抱枕 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 2 | `3861217679289483441` | 变身小兔子公仔挂件可爱草莓兔玩偶 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 3 | `3861219513081135145` | 可爱大眼猫咪毛绒趴趴玩偶公仔团团猫 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 4 | `3861219126735405070` | 亚系毛绒玩偶挂件冷帽灰星星兔 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 5 | `3860856313626100173` | 睡觉陪伴长条抱枕软体大兔子毛绒玩具 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 6 | `3860856635689926990` | 可爱减压超大捏捏抱枕安抚动物玩偶 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 7 | `3860857183398920452` | 女生睡觉专用卡皮巴拉抱枕水豚吧啦 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 8 | `3860858879994888197` | 床上侧睡夹腿神器可爱小羊长条抱枕 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 9 | `3860856118062481817` | 午睡趴枕抱枕公仔仿真母鸡毛绒玩偶 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 10 | `3861039644430958933` | 可爱长腿苹果抱枕床上靠垫毛绒玩具 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 11 | `3861038879800951013` | 酒红连帽变身小熊大号毛绒公仔 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 12 | `3861040922192117896` | 可爱仿真肉粉小香猪玩偶毛绒玩具抱枕 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 13 | `3860523284135281113` | 可爱呆萌泡芙系列小动物钥匙扣 | 🟠 滞销 | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 14 | `3858480380525019528` | 正版Pingu企鹅包包挂件（美泰官方标） | ⚠️ 高危IP | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 15 | `3858654526559093051` | 轻松熊拉链款藏礼物书包挂件（San-X） | ⚠️ 高危IP | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 16 | `3861039272832401812` | 包挂件ob11萝莉气质（CHANEL双C暗雷） | ⚠️ 高危IP | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |
| 17 | `3858657743430877344` | 轻松熊自嘲熊鼻孔鸡chicawa挂件（四重IP） | ⚠️ 高危IP | `0` | 下架放仓库 | ✅ **已下架放仓库**（已移出「售卖中」） |

- **回读校验**：刷新 [抖店商品管理（售卖中）](https://fxg.jinritemai.com/ffa/g/list?sov_draft_status=0&sov_goodsType=0) 显示共 **`52`** 条；上述 17 个 `product_id` 在「售卖中」合并检索结果为 **`0`** 条，清单外商品零触碰。
