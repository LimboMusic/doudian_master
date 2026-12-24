---
name: doudian-draft-edit
description: 编辑抖店（fxg.jinritemai.com）草稿箱商品的完整流程——修改标题/短标题、设置无品牌、主图3:4智能裁剪、清理商品详情图（只保留前N张）、勾选付款减库存、保存草稿（严禁再设置满2件9折等满件折扣）。全程优先用 javascript_tool 操作 DOM，只在关键节点截图。入口：从晓风搬家上货（xfdyorder.zzbtool.com）上货记录列表 → 点「快速编辑」→ 点「去抖店编辑」进入编辑页。当用户说「编辑草稿」「改抖店草稿箱商品」「加前缀」「清理详情图」「保存草稿」「从晓风进入」「快速编辑去抖店」等，或者提供了抖店编辑URL（fxg.jinritemai.com/ffa/g/create?product_id=...），就使用本 skill。
metadata:
  author: doudian-master
  domain: 抖店/草稿箱自动化
---

# 抖店草稿箱商品编辑 · Skill

用 Codex-in-Chrome 的 `javascript_tool` 驱动抖店发品页，尽量减少截图，全程 JS 操作 DOM。

## 0. 前置：工具加载（一次性全部加载）

开始前**一次 ToolSearch 加载所有工具**，不要分多次调用：

```
ToolSearch: select:mcp__Claude_in_Chrome__javascript_tool,mcp__Claude_in_Chrome__navigate,mcp__Claude_in_Chrome__get_page_text,mcp__Claude_in_Chrome__find,mcp__Claude_in_Chrome__tabs_context_mcp,mcp__Claude_in_Chrome__browser_batch
```

> ℹ️ **navigate 域名说明**（实测）：
> - `xfdyorder.zzbtool.com` ✅ 可直接 navigate（不带 tabId，自动返回 tabId）
> - `fxg.jinritemai.com` ✅ 可在已有 tabId 上 navigate（同一 tab 跳转）
> - 其他陌生域名 ❌ 会报 "Navigation to this domain is not allowed"

---

## 1. 前置：查看晓风草稿记录列表

**入口始终是晓风上货记录页，而非抖店自己的草稿箱。**

> 🚦 **硬规则（编辑草稿箱必守）**：一律**先打开晓风草稿箱 / 上货记录页**，从【草稿箱】状态行读取抖店商品 ID 与编辑页网址，再 navigate 进编辑页。**不要凭记忆或历史 ID 硬编**——历史 ID 可能早已发布，误编在售商品有风险（本项目发生过：拿一条已发布的 `3808...` 当草稿去编辑，正确的草稿箱 ID 应是从晓风读出的 `3827...` 段）。
>
> ⚠️ **晓风未授权（掉授权）处理**：若 move_list 表格为空、弹「温馨提示：当前无法获取店铺信息，请点击 **去授权**」，或接口 `move_log/list` 返回 `code:20004 找不到授权信息` —— 说明晓风对该抖店店铺的授权失效。**别在晓风页硬刷**，改走 **抖店 → 服务市场 → 点晓风** 链路重建授权：
> 1. 打开抖店工作台 → 进服务市场（`fuwu.jinritemai.com`）→ 右侧「常用服务 / 已购服务」点「晓风上货-商品管理管家 / 专家」进入晓风（此举会重建授权）。
> 2. 回到 `#/move_list`，`move_log/list` 即返回 `code:0 获取成功`，表格正常加载。
> 3. Playwright 侧已封装：`scripts/xf-enter-and-list-drafts.ts`（复用 `src/features/xf-ali-find-low-goods` 的 `navigateViaDouyinServiceMarket`）自动走这条链路并把草稿箱 ID + 标题导出到 `.data/move-list-probe/enter-*/draft-ids.json`：
>    `XF_USE_EDGE=1 EDGE_USER_DATA_DIR=system PLAYWRIGHT_HEADED=1 npx tsx scripts/xf-enter-and-list-drafts.ts`（须先完全退出 Edge）。

### 1a. 导航到晓风上货记录页（实测可直接 navigate）

```
navigate（不带 tabId）: https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList
```

返回结果中包含 `tabId`，记录下来用于后续操作。等待约 2 秒让列表渲染。

**关闭弹窗（如有）：** 页面加载后可能弹出"温馨提示"等对话框，用 `find` 找到"关闭"按钮点击。

### 1b. 读取草稿记录列表（JS 优先，get_page_text 备用）

**先用 JS 提取**（token 低，只返回需要的字段）：

```js
await new Promise(r => setTimeout(r, 2000));
// 抖店商品ID 在每行 td 里，格式固定
const rows = Array.from(document.querySelectorAll('tr')).filter(tr => tr.querySelectorAll('td').length >= 4);
const items = rows.map((tr, i) => {
  const tds = tr.querySelectorAll('td');
  const name = tds[1]?.innerText?.trim().split('\n')[0] || '';
  const doudianId = tds[1]?.innerText?.match(/(\d{16,})/)?.[1] || '';
  const status = tds[3]?.innerText?.trim() || '';
  return { i: i+1, name: name.slice(0, 25), doudianId, status };
}).filter(x => x.name && x.status === '草稿箱');
return items;
```

若 JS 返回空数组，**退回 `get_page_text`**（token 较多，约 3000–4000），从文本中按格式解析（`ID: <数字>` 后跟 `草稿箱` 的行）。

**只展示"草稿箱"状态**，输出格式（尽量附商品首图、抖店编辑链接与 1688 源链接）：

```
序号 | 商品名（前25字） | 抖店商品ID | 抖店编辑链接 | 1688源链接 / 主图
1    | 创意新款洗脸猪猪玩偶...  | 3827035110444762036 | https://fxg.jinritemai.com/ffa/g/create?product_id=3827035110444762036&entrance=draft | ...
2    | 可爱薯片小猫包包挂件...  | 3827035140450812397 | https://fxg.jinritemai.com/ffa/g/create?product_id=3827035140450812397&entrance=draft | ...
共 N 条草稿箱待处理
```

若用户未指定，**默认从第1条开始逐条处理**，无需等待确认直接开始。

---

## 2. 入口：从晓风列表进入抖店编辑页

> ⚠️ **不要点"去抖店编辑"**（实测：点击会在组外新窗口打开，MCP 拿不到 tabId）。  
> **正确做法：从侧边面板读取商品 ID，然后直接 navigate 到 fxg 编辑 URL。**

### 2a. 点"快速编辑"，读取面板里的 product_id（合并一次 JS）

已知 product_id（从 §1b 列表中已提取）时，**直接跳到 §2b**，无需打开侧边面板。

若 product_id 未知，一次 JS 点击 + 等待 + 读取：

```js
// 第 N 条（0-indexed）：btns[N]
Array.from(document.querySelectorAll('button')).filter(b => b.textContent.trim() === '快速编辑')[0]?.click();
await new Promise(r => setTimeout(r, 1200));
const panel = document.querySelector('.ant-drawer-body, [class*="drawer"]');
// 抖店 product_id 是 15+ 位数字（面板里第一个"ID: <数字>"）
const ids = [...panel.innerText.matchAll(/ID:\s*(\d{15,})/g)].map(m => m[1]);
return ids; // 返回面板里所有商品的 product_id 列表
```

### 2b. 直接 navigate 进入编辑页（同一 tabId）

```
navigate(tabId=晓风tabId, url=https://fxg.jinritemai.com/ffa/g/create?product_id=<ID>&entrance=draft)
```

此后所有操作继续用**同一 tabId**，无需记录新 tab。  
处理完后用同一 tabId navigate 回晓风，继续下一条。

### 2c. 等待编辑页加载

```js
await new Promise(r => setTimeout(r, 4000));
const title = document.getElementById('pg-title-input')?.value;
return title; // 有值说明页面已就绪
```

> ⚠️ **进编辑页先关「新手引导」浮层**：抖店编辑页有时弹新手引导气泡（DOM class 含 `ecom-guide`，如 `ecom-guide-single-content-wrapper`），会**拦截后续所有点击**（Playwright 报 `... intercepts pointer events`；JS click 也可能点空、卡住整条流程）。页面就绪后**先关掉它再操作**：
>
> ```js
> // 关闭新手引导浮层：点"我知道了/知道了/跳过/关闭/完成"，兜底按 Esc
> for (const t of ['我知道了','知道了','跳过','关闭','完成']) {
>   const el = [...document.querySelectorAll("[class*='ecom-guide'] *")].find(e => e.textContent?.trim() === t);
>   if (el) { el.click(); await new Promise(r=>setTimeout(r,300)); }
> }
> document.querySelector("[class*='ecom-guide'] [class*='close'], [class*='ecom-guide'] .anticon-close")?.click();
> ```

处理完保存后，用同样方式 navigate 回晓风，再处理下一条：

```js
navigate(tabId=同一tab, url='https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList')
// 再点快速编辑 → 读取下一条 ID → navigate 到下一条编辑页
```

---

## 3. 平台字符计数规则（重要！）

抖店平台的字符数 ≠ JS `.length`。规则：

| 字符类型 | 平台计数 |
|----------|---------|
| 中文汉字 | 2 |
| ASCII（a-z A-Z 0-9）| 1 |
| 全角括号 `【】` | **1 各**（不是2！） |
| 其他全角标点 | 2 |

**标题上限：60 平台字符**（错误提示"最长不能超过30个汉字"）  
**短标题上限：24 平台字符**

计算函数：

```js
function platformLen(str) {
  let count = 0;
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp === 0x3010 || cp === 0x3011) count += 1;      // 【】
    else if (cp > 0x7F) count += 2;                       // 中文/全角
    else count += 1;                                       // ASCII
  }
  return count;
}
```

添加前缀（如 `【福利款】`）前，先计算前缀的平台字符数（`【福利款】` = 8），再从原标题末尾裁掉等量字符，保证总长 ≤ 60。

> ⚠️ **短标题必须用 `platformLen()` 计算，不能口算**（实测多次算错）。短标题上限 24，`【福利款】` 占 8，正文最多 8 个汉字（=16 平台字符）。
>
> **短标题 JS 自动裁剪模板**（用在 §10 大批量模板里，永不超限）：
> ```js
> let shortBody = '关键词关键词关键词关键词'; // 从商品名提炼，可稍长
> while (platformLen(prefix + shortBody) > 24) shortBody = shortBody.slice(0, -1);
> const shortTitle = prefix + shortBody;
> ```

---

## 4. 修改商品标题

> 🚦 **标题来源约定（用户明确要求）**：有对应蝉妈妈对标商品链接的新品草稿，**优先直接复制对标蝉妈妈链接的商品标题，并调换里面词语的前后顺序**（同时确保总长 ≤ 60 平台字符，且剔除品牌名/IP 词/「批发」「正版」等违禁词），完整保留高转化搜索词组。

```js
// React 受控输入必须用 nativeInputSetter，否则 React 不感知变化
const titleInput = document.getElementById('pg-title-input');
const nativeInputSetter = Object.getOwnPropertyDescriptor(
  window.HTMLInputElement.prototype, 'value'
).set;
nativeInputSetter.call(titleInput, newTitle);
titleInput.dispatchEvent(new Event('input', { bubbles: true }));
titleInput.dispatchEvent(new Event('change', { bubbles: true }));
return { value: titleInput.value, length: titleInput.value.length };
```

---

## 5. 修改导购短标题

短标题输入框无 id，靠 placeholder 识别：

```js
const shortInput = Array.from(document.querySelectorAll('input.ecom-g-input'))
  .find(el => el.placeholder?.includes('建议填写简明准确'));
// 同样用 nativeInputSetter + dispatchEvent
```

若原短标题为空，根据商品名自行提炼，格式：`【前缀】关键词` ≤ 24平台字符。

---

## 6. 类目属性：设置无品牌 & 玩具类目合规必填项（重要！）

品牌字段是下拉，但有快捷链接：

```js
const links = document.querySelectorAll('a');
for (const a of links) {
  if (a.textContent.trim() === '无品牌') { a.click(); break; }
}
await new Promise(r => setTimeout(r, 500));
// 验证：检查 span 里是否出现"已输入『无品牌』"
```

产地字段：若页面有 `产地` 标签且有"国产"选项则选之，否则跳过。

### 6a. 玩具类目强制合规修改（防 3C 资质驳回与虚假信息占位符）
编辑**玩具/毛绒布艺类**抖店草稿时，必须逐项检查并修正以下 4 个类目属性：
1. **生产企业名称（企业名称）**：必须填写**真实的 1688 货源厂家全称**（如 `容城县杨克声玩具店`、`扬州索码里家居有限公司`），严禁留空或保留「见详情/无/1688店铺简称」；
2. **玩具类型**：**严禁选「电玩具」**，统一改为 **「其他玩具」**（纯毛绒公仔规避 3C 认证弹窗与审核驳回）；
3. **适用年龄**：统一改为 **「14周岁以上」**（符合年轻女性/成人治愈摆件定位并规避儿童 3C 强检）；
4. **生产企业统一社会信用代码（及生产企业地址等非必填项）**：若在 1688 货源页查不到真实代码，**一律清空为空字符串**，严禁保留 `查看详情`、`见详情`、`（查看详情）` 等搬家默认占位字样。

---

## 7. 主图3:4 智能裁剪

主图3:4 区域在"图文信息"标签下，但**不需要手动切换标签**，直接用 JS 找文本节点点击：

```js
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
let node;
while ((node = walker.nextNode())) {
  if (node.textContent.trim() === '从1:1主图智能裁剪') {
    node.parentElement.scrollIntoView({ block: 'center' });
    await new Promise(r => setTimeout(r, 500));
    node.parentElement.click();
    await new Promise(r => setTimeout(r, 1000));
    break;
  }
}
// 成功标志：按钮文字变为"取消智能裁剪"
```

---

## 8. 商品详情图片清理 + 保存草稿（合并调用）

详情图删除按钮选择器：`i.styles_iconDelete__y_88a`

**策略：每次点击 index=N 的按钮（第 N+1 张），等 150ms 让 React 更新，循环直到剩 N 张。**

```js
// 保留前 keepCount 张，默认 3
async function deleteDetailImagesAfter(keepCount = 3) {
  let count = document.querySelectorAll('i.styles_iconDelete__y_88a').length;
  while (count > keepCount) {
    const btns = document.querySelectorAll('i.styles_iconDelete__y_88a');
    if (btns.length <= keepCount) break;
    btns[keepCount].click();           // 点第 keepCount+1 张（0-indexed）
    await new Promise(r => setTimeout(r, 150));
    count = document.querySelectorAll('i.styles_iconDelete__y_88a').length;
  }
  return count;
}
return await deleteDetailImagesAfter(3);
```

**注意：**
- 不能去掉 150ms 延迟，否则 React 没时间更新列表，连续点击会漏删
- 不要用无延迟的批量 for 循环，会超时（CDP 45s 限制）
- 如果 > 15 张需要删，分批调用，每批 10 张左右

**检查前 3 张是否有品牌背景：**

目视检查图片缩略图是否有品牌水印文字（如 "oisisisne"、"WORK & LEISURE SPACE"、"freedom" 等）。若有，用同样方式删除对应图片（点 index=0/1/2 的按钮）。截图权限不可用时跳过，提示用户自行检查。

**详情图清理 + 保存草稿合并为一次 JS 调用（实测更高效）：**

```js
// 清理详情图
const keepCount = 3;
let count = document.querySelectorAll('i.styles_iconDelete__y_88a').length;
const initial = count;
while (count > keepCount) {
  const btns = document.querySelectorAll('i.styles_iconDelete__y_88a');
  if (btns.length <= keepCount) break;
  btns[keepCount].click();
  await new Promise(r => setTimeout(r, 150));
  count = document.querySelectorAll('i.styles_iconDelete__y_88a').length;
}
// 直接保存草稿
const saveBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === '保存草稿');
saveBtn?.click();
await new Promise(r => setTimeout(r, 2500));
const saved = document.body.innerText.includes('草稿最后保存于');
return { imgInitial: initial, imgFinal: count, saved };
```

---

## 9. 订单库存计数（必选「付款减库存」）& 满件折扣红线（严禁设置满 2 件 9 折）

> 🚦 **订单库存计数约定（用户明确要求）**：每条草稿保存前，必须检查页面中的「订单库存计数 / 库存计数」单选框，**一律勾选「付款减库存」**（而非「下单减库存」），防止恶意拍下不付款锁死库存。
>
> 🚫 **满件折扣红线（2026-12-24 用户明确指令，永久生效）**：**后续严禁再点击「一键采纳」或设置「满 2 件 9 折」等任何满件折扣**，避免与纯 7 折商品券或平台立减叠加侵蚀利润。草稿页默认跳过满件折扣模块；若发现已勾选/已开启满 2 件 9 折，须主动取消/关闭。

---

## 10. 大批量模板（每件商品的完整单次 JS）

每件商品在编辑页上的操作可压缩为**两次 JS 调用**，大幅减少 token 往返：

**第一次调用（标题+短标题+无品牌+主图，严禁采纳满件折扣）：**

```js
function platformLen(str) {
  let c = 0;
  for (const ch of str) { const cp = ch.codePointAt(0); c += (cp===0x3010||cp===0x3011) ? 1 : cp>0x7F ? 2 : 1; }
  return c;
}
const prefix = '【福利款】';
const orig = document.getElementById('pg-title-input').value;
let body = orig;
while (platformLen(body) > 60 - platformLen(prefix)) body = body.slice(0, -1);
const newTitle = prefix + body;
// 短标题：从原标题前段提炼关键词，JS 自动裁剪到 ≤24
let shortBody = orig.slice(0, 10); // 取前10字作为候选，足够覆盖8字上限
while (platformLen(prefix + shortBody) > 24) shortBody = shortBody.slice(0, -1);
const shortTitle = prefix + shortBody;

const ns = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const ti = document.getElementById('pg-title-input');
ns.call(ti, newTitle); ti.dispatchEvent(new Event('input',{bubbles:true})); ti.dispatchEvent(new Event('change',{bubbles:true}));
await new Promise(r=>setTimeout(r,300));
const si = Array.from(document.querySelectorAll('input')).find(el=>el.placeholder?.includes('建议填写简明准确'));
ns.call(si, shortTitle); si.dispatchEvent(new Event('input',{bubbles:true})); si.dispatchEvent(new Event('change',{bubbles:true}));
await new Promise(r=>setTimeout(r,300));
for (const a of document.querySelectorAll('a')) { if (a.textContent.trim()==='无品牌'){a.click();break;} }
await new Promise(r=>setTimeout(r,600));
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); let n;
while((n=w.nextNode())) { if(n.textContent.trim()==='从1:1主图智能裁剪'){n.parentElement.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,400));n.parentElement.click();await new Promise(r=>setTimeout(r,800));break;} }
// 严禁点击「一键采纳」满2件9折
await new Promise(r=>setTimeout(r,500));
return { newTitle, titleLen: platformLen(newTitle), shortTitle, shortLen: platformLen(shortTitle) };
```

**第二次调用（详情图清理 + 保存草稿）：**

```js
const keep=3; let cnt=document.querySelectorAll('i.styles_iconDelete__y_88a').length, init=cnt;
while(cnt>keep){const b=document.querySelectorAll('i.styles_iconDelete__y_88a');if(b.length<=keep)break;b[keep].click();await new Promise(r=>setTimeout(r,150));cnt=document.querySelectorAll('i.styles_iconDelete__y_88a').length;}
Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='保存草稿')?.click();
await new Promise(r=>setTimeout(r,2500));
return { imgInitial:init, imgFinal:cnt, saved: document.body.innerText.includes('草稿最后保存于') };
```

---

## 11. 执行顺序 & 截图节点

| 步骤 | 方式 | 截图？ |
|------|------|--------|
| 进入晓风上货列表 | navigate（不带 tabId）直接跳转，从返回结果取 tabId | ❌ |
| 关闭弹窗（如有） | find + click 关闭按钮 | ❌ |
| 读取草稿列表 | get_page_text 解析（JS 选择器在此页失效） | ❌ |
| 点快速编辑 | JS click 第N个"快速编辑"按钮 | ❌ |
| 从面板读取 product_id | JS 读面板 innerText 提取 ID | ❌ |
| 进入编辑页 | navigate(同一tabId, fxg...product_id) | ❌ |
| 等待编辑页加载 | JS 读 pg-title-input.value（等4s）| ❌ |
| 标题+短标题+无品牌+主图+折扣 | **合并一次 JS 调用**（见§10模板） | ❌（JS 返回值验证）|
| 详情图清理 + 保存草稿 | **合并一次 JS 调用**（见§10模板） | ❌（JS 返回 saved=true 验证）|
| 处理下一条 | navigate 回晓风，重复上述流程 | ❌ |

**过程可免截图提速，但汇报结果时务必尽量附商品主图（提取首图 URL 或存 `data/assets/main_images/<product_id>/`）及可点击链接**。

---

## 12. 完成后汇报格式（加图 + 加链接规范）

凡汇报已编辑/待处理的草稿商品，**必须附抖店编辑链接、1688 源链接（若获取到 ERP 编码）以及关键主图/3:4 确认图**：

```
✅ 草稿已保存（2026-06-23 10:53:58）

- 商品标题：【福利款】KT猫书包挂件...（60/60字）
- 导购短标题：【福利款】KT猫咬叫玩偶挂件（24/24字）
- 品牌：无品牌 ✓
- 主图3:4：已从1:1智能裁剪 ✓
- 详情图：最终保留 X 张（原 N 张）
- 前3张品牌背景：[干净 / 第X张有水印已删除]
- 满件折扣：未设置（按红线禁用满2件9折） ✓
- 快捷链接：[抖店编辑](https://fxg.jinritemai.com/ffa/g/create?product_id=<ID>&entrance=draft) | [1688源链接](https://detail.1688.com/offer/<erp_code>.html) | [晓风上货记录](https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList)
- 商品主图/截图：![主图](data/assets/main_images/<ID>/main.jpg)（或外链缩略图 URL）
```

---

## 13. 常见坑

| 问题 | 原因 | 解法 |
|------|------|------|
| xfdyorder 列表 JS 选择器返回空 | `.ant-table-tbody tr.ant-table-row` 在此页不生效 | 改用 `get_page_text` 读文本后解析 |
| "Navigation to this domain is not allowed" | 扩展不允许 navigate 跳转到陌生新域名 | xfdyorder 和 fxg.jinritemai.com 实测均可直接 navigate（同一 tabId）|
| 点"去抖店编辑"后拿不到新 tabId | 新 tab 在组外新窗口 | 从面板文字取 product_id，直接 navigate 到 fxg 编辑 URL |
| 短标题超限 | 口算平台字符数 | 必须用 `platformLen()`；`【福利款】`=8，正文最多8汉字=16，合计24 |
| 导航被"离开页面?"拦截 | 页面有未保存更改 | `navigate` 加 `force: true`（同域名内跳转时有效）|
| 标题改了但 React 没感知 | 直接赋值不触发 onChange | 用 `nativeInputSetter + dispatchEvent` |
| 标题超出60字符报错 | 忘记考虑前缀的平台字符数 | 提前用 `platformLen()` 计算，从原标题末尾裁剪 |
| 删图漏删/多删 | 去掉了 150ms 延迟 | 必须保留每次 click 后的 150ms |
| JS 删图超时（45s CDP） | 单次循环过多 | 分批，每批 ≤ 15 张 |
| `从1:1主图智能裁剪` 点不到 | 元素在可视区外 | 先 `scrollIntoView` 再 `click` |
| `一键采纳` 点了没生效 | React 异步更新 | click 后 `await 500ms` 再验证值 |
| 编辑页点击全部失效 / 某步超时卡死 | `ecom-guide-*` 新手引导浮层拦截 pointer events | 进页面先关引导浮层（点"我知道了/跳过/关闭"或 Esc）再操作；非关键步骤（如设年龄）建议失败只告警、不中断保存 |
| 晓风草稿列表空 / 弹"去授权" / `20004 找不到授权信息` | 晓风对抖店店铺授权失效 | 走 抖店→服务市场→点晓风 重建授权（脚本 `scripts/xf-enter-and-list-drafts.ts`），再回 move_list 读取 |
