---
name: doudian-draft-edit
description: 编辑抖店（fxg.jinritemai.com）草稿箱商品的完整流程——修改标题/短标题、设置无品牌、主图3:4智能裁剪、清理商品详情图（只保留前N张）、采纳满件折扣、保存草稿。全程优先用 javascript_tool 操作 DOM，只在关键节点截图。入口：从晓风搬家上货（xfdyorder.zzbtool.com）上货记录列表 → 点「快速编辑」→ 点「去抖店编辑」进入编辑页。当用户说「编辑草稿」「改抖店草稿箱商品」「加前缀」「清理详情图」「满2件9折」「保存草稿」「从晓风进入」「快速编辑去抖店」等，或者提供了抖店编辑URL（fxg.jinritemai.com/ffa/g/create?product_id=...），就使用本 skill。
metadata:
  author: doudian-master
  domain: 抖店/草稿箱自动化
---

# 抖店草稿箱商品编辑 · Skill

用 Claude-in-Chrome 的 `javascript_tool` 驱动抖店发品页，尽量减少截图，全程 JS 操作 DOM。

## 0. 前置：工具加载

开始前必须 ToolSearch 加载 `mcp__Claude_in_Chrome__browser_batch` 和 `mcp__Claude_in_Chrome__javascript_tool`：

```
ToolSearch: select:mcp__Claude_in_Chrome__browser_batch,mcp__Claude_in_Chrome__javascript_tool,mcp__Claude_in_Chrome__navigate
```

tabId 由用户提供，固定使用，**不要**调用 `tabs_context_mcp`。

> ⚠️ **navigate 的域名限制**：Claude in Chrome 的 `navigate` 工具**只允许在已打开的域名内跳转**，不能从零导航到新域名（会报 "Navigation to this domain is not allowed"）。所有目标页面必须由**用户手动在 Chrome 里打开**，Claude 拿到 tabId 后用 `javascript_tool` / `find` / `browser_batch` 操作已打开的页面。`navigate` 只用于同域名内的 URL 切换（如草稿箱页面换 product_id）。

---

## 1. 入口：从晓风上货列表进入编辑页

### 1a. 导航到晓风上货记录页

```
navigate: https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList
```

tabId 固定为晓风页面的 tab，**不要**调用 `tabs_context_mcp`。

**关闭弹窗（如有）：** 页面加载后可能弹出"温馨提示"等对话框，用 `find` 找到"关闭"按钮点击，或点击对话框右上角 X。

```js
// 用 find 找关闭按钮
find: { query: "关闭弹窗 或 关闭按钮", tabId }
// 若找不到则截图确认是否有弹窗
```

### 1b. 点击"快速编辑"

在上货记录表格的操作列找目标行的"快速编辑"按钮：

```js
// 用 find 定位
find: { query: "快速编辑", tabId }
// 点击第一个（或指定行的）"快速编辑"按钮
```

点击后右侧弹出"快捷编辑商品"侧边面板，面板左侧列出所有商品条目。

### 1c. 点击"去抖店编辑"

侧边面板中每条商品下方都有"去抖店编辑 >"按钮/链接，点击目标商品的该按钮：

```js
find: { query: "去抖店编辑", tabId }
// 点击第一个（或目标商品对应的）"去抖店编辑"按钮
```

点击后**自动在新标签页**打开抖店后台编辑页，URL 形如：  
`https://fxg.jinritemai.com/ffa/g/create?product_id=<ID>&entrance=draft`

**记录新标签页的 tabId**，后续所有 JS 操作都在这个新 tab 里执行。

### 1d. 等待编辑页加载

切换到新 tabId，轮询直到标题输入框有值：

```js
await new Promise(r => setTimeout(r, 2000));
const title = document.getElementById('pg-title-input')?.value;
return title;
```

---

## 2. 平台字符计数规则（重要！）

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

---

## 3. 修改商品标题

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

## 4. 修改导购短标题

短标题输入框无 id，靠 placeholder 识别：

```js
const shortInput = Array.from(document.querySelectorAll('input.ecom-g-input'))
  .find(el => el.placeholder?.includes('建议填写简明准确'));
// 同样用 nativeInputSetter + dispatchEvent
```

若原短标题为空，根据商品名自行提炼，格式：`【前缀】关键词` ≤ 24平台字符。

---

## 5. 类目属性：设置无品牌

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

---

## 6. 主图3:4 智能裁剪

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

## 7. 商品详情图片清理（保留前 N 张）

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

截一张缩略图区域的截图（这是允许截图的少数场景之一），目视检查是否有品牌水印文字（如 "oisisisne"、"WORK & LEISURE SPACE"、"freedom" 等）。若有，用同样方式删除对应图片（点 index=0/1/2 的按钮）。

---

## 8. 满件折扣：采纳 9折

```js
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
let node;
while ((node = walker.nextNode())) {
  if (node.textContent.trim() === '一键采纳') {
    node.parentElement.scrollIntoView({ block: 'center' });
    await new Promise(r => setTimeout(r, 400));
    node.parentElement.click();
    break;
  }
}
await new Promise(r => setTimeout(r, 500));
// 验证：检查"满2件"输入框的值是否变为推荐折扣数字
```

---

## 9. 保存草稿

```js
const btn = Array.from(document.querySelectorAll('button'))
  .find(b => b.textContent.trim() === '保存草稿');
btn?.click();
await new Promise(r => setTimeout(r, 2000));
// 成功标志：页面出现"草稿最后保存于 YYYY-MM-DD HH:mm:ss"
const saved = document.body.innerText.includes('草稿最后保存于');
return { saved };
```

---

## 10. 执行顺序 & 截图节点

| 步骤 | 方式 | 截图？ |
|------|------|--------|
| 进入晓风上货列表 | navigate 到 xfdyorder.zzbtool.com | ❌ |
| 关闭弹窗（如有） | find + click 关闭按钮 | ❌ |
| 点快速编辑 | find + click "快速编辑" | ❌ |
| 点去抖店编辑 | find + click "去抖店编辑" | ❌ |
| 等待编辑页加载 | JS 轮询 title 输入框（新 tabId）| ❌ |
| 标题/短标题 | JS nativeInputSetter | ❌（JS 返回值验证）|
| 无品牌 | JS click "无品牌"链接 | ❌ |
| 主图3:4 | JS 文本节点 click | ❌ |
| 详情图清理 | JS 循环 click | ✅ 清理后截一张确认 |
| 满件折扣 | JS 文本节点 click | ❌ |
| 保存草稿 | JS button click | ✅ 确认"草稿最后保存于"出现 |

**只截 2 次图：详情图清理完成后 + 保存成功后。**

---

## 11. 完成后汇报格式

```
✅ 草稿已保存（2026-06-23 10:53:58）

- 商品标题：【福利款】KT猫书包挂件...（60/60字）
- 导购短标题：【福利款】KT猫咬叫玩偶挂件（24/24字）
- 品牌：无品牌 ✓
- 主图3:4：已从1:1智能裁剪 ✓
- 详情图：最终保留 X 张（原 N 张）
- 前3张品牌背景：[干净 / 第X张有水印已删除]
- 满件折扣：满2件9折，折扣价 ¥XX~¥XX ✓
```

---

## 12. 常见坑

| 问题 | 原因 | 解法 |
|------|------|------|
| "Navigation to this domain is not allowed" | 扩展不允许 navigate 跳转到新域名 | 用户手动打开页面，Claude 只操作已打开的 tab |
| 导航被"离开页面?"拦截 | 页面有未保存更改 | `navigate` 加 `force: true`（同域名内跳转时有效）|
| 标题改了但 React 没感知 | 直接赋值不触发 onChange | 用 `nativeInputSetter + dispatchEvent` |
| 标题超出60字符报错 | 忘记考虑前缀的平台字符数 | 提前用 `platformLen()` 计算，从原标题末尾裁剪 |
| 删图漏删/多删 | 去掉了 150ms 延迟 | 必须保留每次 click 后的 150ms |
| JS 删图超时（45s CDP） | 单次循环过多 | 分批，每批 ≤ 15 张 |
| `从1:1主图智能裁剪` 点不到 | 元素在可视区外 | 先 `scrollIntoView` 再 `click` |
| `一键采纳` 点了没生效 | React 异步更新 | click 后 `await 500ms` 再验证值 |
