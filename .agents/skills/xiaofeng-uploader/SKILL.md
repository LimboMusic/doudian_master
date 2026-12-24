---
name: xiaofeng-uploader
description: 用 Playwright 自动化「晓风搬家上货」(xfdyorder.zzbtool.com) 相关流程——选品筛选、批量/单店铺货到抖店草稿箱等。当要写或调试任何晓风（xf / 上货 / 铺货 / 草稿箱 / 1688低价货源 / 选品中心 / 福利品货盘）相关脚本时使用。封装了登录环境、iframe 拓扑、选择器坑、整条铺货管线。
metadata:
  author: doudian-master
  domain: 晓风/抖店自动化
---

# 晓风搬家上货 · 自动化 skill

写/调晓风相关脚本前先读本文件。晓风是抖店店群常用的第三方上货工具，UI 极其 iframe/跨域，踩过的坑都在这。

## 1. 运行环境（最关键，先定这个）

晓风的核心动作依赖**浏览器插件 + 抖店授权 + 1688 登录**，三者只在**用户本机真实 Edge profile** 里齐全。

- ✅ **用系统 Edge persistent context**：`launchEdgePersistentContext()`（`src/utils/edge-persistent.ts`），跑前 env：
  `XF_USE_EDGE=1 EDGE_USER_DATA_DIR=system npx tsx scripts/<your>.ts`
- ⚠️ **跑前必须完全退出 Edge**（含托盘），否则 profile 被占用报错。代码里先 `Stop-Process -Name msedge -Force`。
- ❌ **vanilla chromium + storage-state 不行**：storage-state 只含抖店 `*.jinritemai.com`，没有晓风 `xfdyorder.zzbtool.com` / `air.1688.com` 登录态 → 商品区显示「立即登录」、店铺「无法获取」。
- ❌ **Codex-in-Chrome 扩展不行**：对 `air.1688.com` / `detail.1688.com` 一律 Permission denied（截图/读DOM/find 都进不去），且点啥都开新 1688 标签、坐标点击因视口变动不准。**只有 Playwright 能驱动 1688 层。**
- 注意：Playwright 启动的 Edge **默认不加载扩展**。凡是依赖「晓风插件」跨 frame 协调的动作（如底部「批量铺货」），全自动可能失效 → 这类步骤留给人工（半自动）。
- ⚠️ **晓风掉授权**：若 `move_list` / 商品区弹「当前无法获取店铺信息，请点击 **去授权**」或接口 `move_log/list` 返回 `code:20004 找不到授权信息`，说明晓风对该抖店店铺授权失效。**别直连晓风页硬刷**，改走 **抖店 → 服务市场（`fuwu.jinritemai.com`）→ 点「晓风上货-商品管理管家/专家」** 进入晓风重建授权，再回 `#/move_list`（`move_log/list` 恢复 `code:0`）。已封装：`scripts/xf-enter-and-list-drafts.ts`（复用本仓 `navigateViaDouyinServiceMarket`），会自动重建授权并导出草稿箱 ID。

## 2. 页面 / iframe 拓扑（dump 真相）

晓风入口 = `https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/...`

| Frame | URL | 内容 |
|---|---|---|
| **frame#0** | `xfdyorder.zzbtool.com`（外壳） | 左侧菜单、底部「批量铺货/添加到云商品库/模板/查看模版」 |
| **frame#2** | `air.1688.com/app/channel-fe/...`（内嵌） | **商品网格 + 全部筛选区 + 全选 + 单个「立即铺货」** |
| frame#1/#3 | op.jinritemai / g.alicdn | 桥接，空 |

→ Playwright 取商品/筛选 frame：`page.frames().find(f => f.url().includes("air.1688.com"))`。
→ 进入页面会异步弹「去授权」「插件未安装」「促销」弹窗，需轮询关（点「取消/关闭窗口/不再显示」或 `.el-dialog__close`）。

## 3. 左侧菜单路由（frame#0 的 href）

`选品中心=#/xf_gyl`、`复制上货=#/fzsh`、`云商品库=#/home/cloudLib`、`商品批量修改=#/multShop`。
「选品中心」是**展开式子菜单**（点了不跳转，展开）：1688商品采集 / **1688低价货源** / 1688商机中心 / 福利品货盘 / 1688分销铺货 / 搜同款铺货 / 1688官方供应链 / 商机选品中心 / 截流选品。
**「1688低价货源」就是 `#/home/aliFindLowGoods`**，是低价选品主战场。

## 4. 「1688低价货源」筛选区（都在 air.1688 frame）

- **所属类目**：级联菜单 `fx-cascader-menu`。hover 一级（如「玩具」）→ 出二级 → 点叶子（如「公仔、玩偶、娃娃」）。
  ⚠️ 菜单滑入有动画，元素 "not stable"：`hover` 后 `sleep(~700ms)` 再 `click({force:true})`。
- **密文面单支持**：抖音/淘宝/拼多多/小红书/快手/京东/微信。按 `getByText("抖音",{exact:true})`（优先在「密文面单支持」行容器内，兜底全局 first）。
- **代发价格**（= 进货价；在「更多筛选」展开后出现）：**预设区间 chip**，不是输入框！
  chip 文案：`3元以下 / 5元以下 / 15元以下 / 20元以下 / 50元以下 / 100元以下 / 100元以上` + 自定义(两个 `placeholder="请输入"` 输入框)。
  「≤N」→ 点 `getByText("N元以下",{exact:true})`；无精确档位 → 自定义第二个「请输入」填上限。
- **更多筛选**：`getByText(/更多筛选/)` 展开，才会出现 代发价格/履约质量/店铺特征/代发单量 等行。
- **排序**：综合 / 代发价格 / 近30天代发订单数 / 近7天 / 上架时间 / 30天复购率。
- **全选 / 批量铺货**：「全选」在 **air.1688 frame** 内（`getByText("全选",{exact})`）；底部「批量铺货」在 frame#0 外壳，跨 frame 读选中（疑似依赖插件）。

## 5. 完整铺货管线（到抖店草稿箱）

1. 筛选 → 全选 → 点「**批量铺货**」。
2. 商品进「**铺货预览**」页：`#/home/aliFindLowGoods?activeKey=newpreview`。
3. 点「**单店铺货**」→ 等全部上货完成。
4. 抖店草稿箱可见（验证 URL）：`https://fxg.jinritemai.com/ffa/g/draft`。
- 定价在「**上货模板**」里配（查看模版/添加模版）。业务规则示例：首次定价 > 进货价；折扣后到手价 < 进货价（净亏）。

## 6. 参考脚本（本仓库）

- `scripts/xf-draft-bulk.ts` — 「批量加草稿箱」半自动 v1：自动筛选（玩偶+密文面单抖音+代发价≤15）+全选，停住等人工点铺货。可直接抄它的 helper（关弹窗 / waitAirFrame / 级联类目 / chip 价格 / 全选）。
- `scripts/xf-probe-draft.ts` — 探路脚本：直达页 + 关弹窗 + 逐 frame dump（截图/HTML/可点文案/关键词命中）到 `.data/xf-probe/<ts>/`。新流程不确定时先用它 dump 真实 DOM，别瞎猜选择器。
- `src/features/xf-ali-find-low-goods/index.ts` — 旧 feature（含 `navigateViaDouyinServiceMarket` 等已 export 的导航函数，可复用「抖店→服务市场→点晓风」链路）。

## 7. 调试方法论

照 appium-debug-flow 那套：**先用一次性脚本探路、每步 dump 真实 DOM 看清结构，跑通后再固化**。晓风 DOM 又深又跨域，凭兜底 `tryClick` 猜选择器只会写出又长又脆的代码。找不到元素时优先 dump（截图 + frame HTML + 打印可见 input 的 placeholder），看清再写。

## 8. 铺货结果汇报规范（加图 + 加链接）

凡向用户汇报筛选出的 1688 货源、铺货预览清单或已入草稿箱商品，**必须尽量加图并附完整可点击链接**：
- **尽量加图**：附商品主图缩略图或铺货关键截图（存入 `data/assets/main_images/<product_id>/` 或 `data/assets/xiaofeng/`，并在汇报中以相对路径或 `/api/file?path=assets/...` 引用）；
- **尽量加链接**：同时贴出 **1688 源链接**（`https://detail.1688.com/offer/<offer_id>.html`）、**抖店草稿编辑链接**（`https://fxg.jinritemai.com/ffa/g/create?product_id=<id>&entrance=draft`）、**抖店草稿箱列表**（`https://fxg.jinritemai.com/ffa/g/draft`）及对应晓风页面路由（如 `https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList`），严禁只报商品标题或孤立 ID。
