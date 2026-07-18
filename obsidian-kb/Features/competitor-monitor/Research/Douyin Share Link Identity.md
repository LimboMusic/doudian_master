---
updated_at: "2026-07-17 16:27 +08:00"
---

# 抖音分享短链与稳定商品 ID 实机验证

## 结论

2026-07-17 真机验证成功：从真实商品详情页打开原生分享面板，点击「复制链接」，通过 Appium 读取剪贴板，可稳定取得 `https://v.douyin.com/.../` 分享短链。不自动跟随重定向，从第一跳 302 `Location` 中提取并交叉校验商品 ID，可得到稳定商品身份。

这是 Appium 补充采集的商品身份主路径。店铺稳定 `shopId` 尚未验证，不得把 `kol_id`、作者类字段或店铺展示名当成店铺 ID。

## 已验证流程

1. 进入商品详情后，用购买区、购物车等标志确认已到达真实详情页，不仅依赖脚本内的页面名称。
2. 检测并关闭 SKU 选择器、优惠弹层等遮挡层。
3. 用 Appium `mobile: clickGesture` 点击右上角「…」。当前版本的「更多工具」面板在截图中可见，但文本不一定出现在 Appium XML；脚本只能先校验 Activity 未切换且页面源已变化。
4. 点击「分享」，以原生分享面板出现「复制链接」作为最终强断言。未出现时立即停止，不再点击剪贴板区域。
5. 主路径：定位原生「复制链接」节点并点击。
6. 降级路径：节点可见但不可点时，只在分享面板结构断言全部通过后，使用窗口比例坐标点击复制区域。
7. 调用 Appium `getClipboard()`；其返回值是 Base64，解码后从分享文案中提取 `v.douyin.com` 短链。
8. 验证剪贴板内容已相对上一次发生变化，且标题与当前商品相符，防止读到旧剪贴板。
9. 立即解析短链第一次 302 响应，禁止自动跟随重定向。
10. 只提取白名单 ID 字段。至少两个字段（例如 `id`、`product_id`、`promotion_id`）值一致时，才标记为稳定商品 ID。

## 主路径与降级路径

| 层级 | 方式 | 使用条件 |
|---|---|---|
| 主路径 | 原生节点点击「复制链接」 + Appium 剪贴板 | 能稳定定位文本节点 |
| 降级路径 | 分享面板结构断言 + 窗口比例坐标 + Appium 剪贴板 | 节点不可点，但面板文本和布局已确认 |
| 失败 | 页面、弹层或剪贴板断言不通过 | 停止本商品采集，不盲点、不沿用旧链接 |

在 1440×3200 实机上观测到的相对位置约为：右上角「…」 `(0.926w, 0.078h)`、「分享」 `(0.103w, 0.788h)`、「复制链接」 `(0.102w, 0.914h)`。这些仅能作为结构断言后的降级参考，不能无条件硬编码。

## 三个实机样本

| 商品 | 分享短链 | 稳定商品 ID | 复制方式 |
|---|---|---:|---|
| 超萌蛋小黄毛绒玩具蛋仔派对玩偶公仔生日礼物送朋友闺蜜 | `https://v.douyin.com/uY5-UMcR6a0/` | `3827278785355579818` | 原生节点 |
| 【直播间同款】缝缝补补补软萌丁熊毛绒玩偶公仔生日礼物送女友闺蜜 | `https://v.douyin.com/VGajrmo_GYk/` | `3827256342113026826` | 关闭 SKU 层后使用原生节点 |
| 【先拍先发】睡衣水豚噜噜毛绒玩偶公仔沙发抱枕娃娃生日礼物送女生 | `https://v.douyin.com/xu5Begs1Dgw/` | `3831345082292896333` | 结构断言后使用比例坐标 |

## 已排除或不适合的方式

- 商品详情为不可调试 WebView，Appium 当时只能取得 `NATIVE_APP`，不能依赖 WebView DOM 直接读链接。
- `adb shell cmd clipboard get` 在该设备返回 `No shell command implementation.`，不能作为剪贴板主路径。
- Activity dump 和 logcat 未提供可靠的短链或商品 ID。
- 旧 WebdriverIO `touchAction` 与 Appium 3 存在 `touch/perform` 协议不兼容，应使用 `mobile: clickGesture`。
- 旧坐标逻辑曾停留在搜索结果页，不能信任脚本中的「detail」名称而不做页面断言。

## 隐私与落盘约束

- 不记录、不持久化完整 302 `Location`；其中可能包含追踪和设备参数。
- 只保存白名单派生值：分享短链、短码、经多字段一致性校验的商品 ID、校验时间和证据状态。
- 不持久化完整剪贴板文案。
- 分享面板截图含私人联系人头像和名称，不得复制到 Obsidian、报告或 Git 跟踪目录。
- 原始调试证据仅留在 gitignored `.data/`，后续按证据保留规则清理。

## 建议的适配器输出

```json
{
  "identityStatus": "confirmed",
  "shareUrl": "https://v.douyin.com/example/",
  "shareCode": "example",
  "productId": "1234567890",
  "matchedIdFields": ["id", "product_id"],
  "copyMethod": "native_node",
  "capturedAt": "2026-07-17T01:00:00+08:00",
  "shopId": null
}
```

`identityStatus` 只有在短链有效、剪贴板新鲜度通过、且至少两个商品 ID 字段一致时才能是 `confirmed`。否则应输出 `provisional` 或 `unresolved`，不得用标题或图片 hash 冒充稳定身份。

## 可复制运行的参考脚本

用途：手机已停在目标商品的真实详情页时，自动打开分享面板、复制短链、解析第一跳 302，最后只输出脱敏结果。脚本不负责搜索商品或进入详情，因为这两步需由上层适配器使用稳定商品卡片识别实现。

建议未来 Agent 把下面代码复制到 gitignored 的 `.data/get-douyin-share-link.mjs`，不要直接复用旧 `probe-shop-nav.mjs` 的商品卡片坐标结论。

```js
import { remote } from "webdriverio";

const HOST = process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1";
const PORT = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
const UDID = process.env.MOBILE_UDID?.trim() || undefined;
const EXPECTED_TITLE = process.env.EXPECTED_PRODUCT_TITLE?.trim() || "";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function requireMatch(source, pattern, message) {
  if (!pattern.test(source)) throw new Error(message);
}

async function waitForSource(driver, pattern, message, timeoutMs = 8_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const source = await driver.getPageSource();
    if (pattern.test(source)) return source;
    await sleep(300);
  }
  throw new Error(message);
}

async function clickAtRatio(driver, xRatio, yRatio) {
  const { width, height } = await driver.getWindowRect();
  await driver.execute("mobile: clickGesture", {
    x: Math.round(width * xRatio),
    y: Math.round(height * yRatio),
  });
}

async function clickFirstDisplayed(driver, selectors) {
  for (const selector of selectors) {
    try {
      const element = await driver.$(selector);
      if (await element.isDisplayed()) {
        await element.click();
        return true;
      }
    } catch {}
  }
  return false;
}

async function openShareSheet(driver) {
  const activityBefore = await driver.getCurrentActivity();
  const sourceBefore = await driver.getPageSource();

  await clickAtRatio(driver, 0.926, 0.078);
  await sleep(600);

  const activityAfter = await driver.getCurrentActivity();
  const sourceAfter = await driver.getPageSource();
  if (activityAfter !== activityBefore || sourceAfter === sourceBefore) {
    throw new Error("右上角点击后未观测到更多工具面板的状态变化");
  }

  const clicked = await clickFirstDisplayed(driver, [
    'android=new UiSelector().text("分享")',
    'android=new UiSelector().description("分享")',
  ]);
  if (!clicked) await clickAtRatio(driver, 0.103, 0.788);
  await waitForSource(driver, /复制链接/, "分享面板中未出现“复制链接”", 4_000);
}

function decodeClipboard(raw) {
  if (!raw) return "";
  const decoded = Buffer.from(raw, "base64").toString("utf8");
  return /v\.douyin\.com/i.test(decoded) ? decoded : raw;
}

function extractShortUrl(text) {
  const match = text.match(/https:\/\/v\.douyin\.com\/[A-Za-z0-9_-]+\/?/i);
  if (!match) throw new Error("剪贴板中没有抖音分享短链");
  return match[0].endsWith("/") ? match[0] : `${match[0]}/`;
}

function extractConfirmedProductId(location, shortUrl) {
  const acceptedKeys = new Set(["id", "product_id", "promotion_id"]);
  const byValue = new Map();
  const visited = new Set();

  function record(key, value) {
    const normalized = String(value ?? "").trim();
    if (!acceptedKeys.has(key) || !/^\d{12,}$/.test(normalized)) return;
    if (!byValue.has(normalized)) byValue.set(normalized, new Set());
    byValue.get(normalized).add(key);
  }

  function scanObject(value, depth) {
    if (depth > 6 || value == null || typeof value !== "object") return;
    for (const [key, nested] of Object.entries(value)) {
      record(key, nested);
      if (typeof nested === "string") scanString(nested, depth + 1);
      else scanObject(nested, depth + 1);
    }
  }

  function scanUrl(value, depth) {
    const url = new URL(value, shortUrl);
    for (const [key, nested] of url.searchParams) {
      record(key, nested);
      scanString(nested, depth + 1);
    }
  }

  function scanString(value, depth = 0) {
    if (depth > 6 || !value || visited.has(value)) return;
    visited.add(value);

    const candidates = [value];
    try {
      const decoded = decodeURIComponent(value);
      if (decoded !== value) candidates.push(decoded);
    } catch {}

    for (const candidate of candidates) {
      try {
        scanUrl(candidate, depth);
      } catch {}
      try {
        scanObject(JSON.parse(candidate), depth);
      } catch {}
    }
  }

  scanUrl(location, 0);
  const confirmed = [...byValue.entries()].filter(([, keys]) => keys.size >= 2);
  if (confirmed.length !== 1) {
    throw new Error(`商品 ID 交叉校验失败：candidateCount=${confirmed.length}`);
  }

  const [productId, keys] = confirmed[0];
  return { productId, matchedIdFields: [...keys].sort() };
}

async function readClipboardText(driver) {
  try {
    return decodeClipboard(await driver.getClipboard());
  } catch {
    return "";
  }
}

async function main() {
  const driver = await remote({
    hostname: HOST,
    port: PORT,
    path: "/",
    logLevel: "warn",
    connectionRetryTimeout: 120_000,
    capabilities: {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:deviceName": "Android",
      "appium:noReset": true,
      "appium:dontStopAppOnReset": true,
      "appium:newCommandTimeout": 300,
      "appium:disableWindowAnimation": true,
      ...(UDID ? { "appium:udid": UDID } : {}),
    },
  });

  try {
    let source = await driver.getPageSource();
    requireMatch(
      source,
      /购物车|加入购物车|立即购买|去购买/,
      "当前页面不是已验证的商品详情页",
    );

    const clipboardBefore = await readClipboardText(driver);

    try {
      await openShareSheet(driver);
    } catch (firstError) {
      // 只在首次打开失败后检查弹层；详情页本身也可能出现“颜色分类”，不能单独作为 SKU 弹层证据。
      const blockedSource = await driver.getPageSource();
      const hasSkuOverlay =
        /(请选择|选择).*规格/.test(blockedSource) &&
        /(确定|完成)/.test(blockedSource);
      if (!hasSkuOverlay) {
        throw firstError;
      }

      await driver.back();
      await sleep(500);
      source = await driver.getPageSource();
      requireMatch(source, /购物车|立即购买|去购买/, "关闭 SKU 层后丢失商品详情页");
      await openShareSheet(driver);
    }

    let copyMethod = "native_node";
    let clicked = await clickFirstDisplayed(driver, [
      'android=new UiSelector().text("复制链接")',
      'android=new UiSelector().description("复制链接")',
      'android=new UiSelector().textContains("复制链接")',
    ]);
    if (!clicked) {
      copyMethod = "validated_ratio_coordinate";
      await clickAtRatio(driver, 0.102, 0.914);
    }

    await sleep(600);
    const clipboardAfter = await readClipboardText(driver);
    if (!clipboardAfter || clipboardAfter === clipboardBefore) {
      throw new Error("剪贴板未更新，拒绝沿用旧分享链接");
    }
    if (EXPECTED_TITLE && !clipboardAfter.includes(EXPECTED_TITLE.slice(0, 8))) {
      throw new Error("剪贴板文案与预期商品标题不匹配");
    }

    const shareUrl = extractShortUrl(clipboardAfter);
    const response = await fetch(shareUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
      headers: { "user-agent": "Mozilla/5.0" },
    });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) {
      throw new Error(`分享短链第一跳不是有效重定向：status=${response.status}`);
    }

    const { productId, matchedIdFields } = extractConfirmedProductId(location, shareUrl);
    const capturedAt = new Date().toISOString();
    console.log(JSON.stringify({
      identityStatus: "confirmed",
      shareUrl,
      shareCode: new URL(shareUrl).pathname.split("/").filter(Boolean)[0],
      productId,
      matchedIdFields,
      copyMethod,
      capturedAt,
      shopId: null,
    }, null, 2));
  } finally {
    await driver.deleteSession().catch(() => {});
  }
}

main().catch((error) => {
  console.error(`[share-link] ${error?.message ?? "unknown error"}`);
  process.exitCode = 1;
});
```

### 运行方式

1. 手机连接电脑并完成 ADB 授权。
2. 用一个终端在仓库根目录启动 Appium：

```powershell
rtk node scripts/run-with-android-sdk.mjs node scripts/run-appium-with-log.mjs
```

3. 把手机停在目标商品的真实详情页，然后在另一个 PowerShell 终端运行：

```powershell
$env:MOBILE_UDID = "4cc03910"
$env:EXPECTED_PRODUCT_TITLE = "目标商品标题的前几个字"
rtk node .data/get-douyin-share-link.mjs
```

`MOBILE_UDID` 要以 `adb devices` 当时的真实输出为准，不应在正式实现中写死。`EXPECTED_PRODUCT_TITLE` 是防止读取旧剪贴板的辅助断言，正式适配器应传入当前候选商品标题。

### 成功输出示例

```json
{
  "identityStatus": "confirmed",
  "shareUrl": "https://v.douyin.com/example/",
  "shareCode": "example",
  "productId": "1234567890",
  "matchedIdFields": ["id", "product_id", "promotion_id"],
  "copyMethod": "native_node",
  "capturedAt": "2026-07-16T17:26:00.000Z",
  "shopId": null
}
```

失败时脚本只输出错误类型，不输出完整剪贴板、重定向 `Location` 或分享面板截图。

### 2026-07-17 真机回归结果

脚本从本笔记的 `js` 代码块中原样提取并运行，完成了以下验证：

- 手机停在 Launcher 时，在任何点击之前以「当前页面不是已验证的商品详情页」安全失败。
- 首版弹层检测把详情页正文的「颜色分类」误判为 SKU 弹层；已改为首次打开失败后，必须同时命中「规格选择 + 确定/完成」才返回关闭。
- 当前抖音版本中「更多工具」在截图可见，但菜单文本不出现在 Appium XML；已改为页面状态变化检查，并以下一层原生「复制链接」作强断言。
- 修正后完整运行成功：新短链 `https://v.douyin.com/D9hloDqqY1Y/`，商品 ID `3827278785355579818`，`id / product_id / promotion_id` 三字段一致，复制方式为 `native_node`，`shopId` 保持 `null`。
- 停止并重新启动 Appium 后，第二次从同一 Obsidian `js` 代码块原样提取执行仍成功：新短链 `https://v.douyin.com/4q5qJocMGmk/`，商品 ID 仍为 `3827278785355579818`，三字段一致，复制方式为 `native_node`。这证明代码块可被后续 Agent 重复提取与执行，不依赖一次性会话。

### 报告中的分享链接契约

- 每次快照保存规范化 `shareUrl`、`shareCode`、`capturedAt`、`productId`、`matchedIdFields` 和 `copyMethod`。
- 候选卡、详情和同款竞争群行显示可点击「打开抖音商品」、可选中短链文本与复制动作。
- 只允许 `https://v.douyin.com/{shareCode}/`，去除 query 和 fragment；不保存完整剪贴板或302 `Location`。
- Top 5 或 `actionable_recommendation` 缺少有效 `shareUrl` 时使用 `share_link_missing` 降级，不允许使用搜索URL或标题冒充。
- 历史报告锁定当时快照的短链；新快照获得新短链时不回写旧报告。

### `shopId` 无法取得时的处理决策

已确认：商品公开结构化详情主路径和店铺分享链降级路径都无法取得稳定 `shopId` 时，保留商品并标记为 `provisional`。它可继续单品观察和补采，但在身份升级为 `confirmed` 前，不得参与：

- 跨店数量与市场广度计算。
- 店铺去重和关联店判断。
- 弱店突破信号。
- 严格同款竞争群。

禁止使用作者 ID、导购 ID、`kol_id`、店铺展示名、标题或图片 hash 冒充稳定店铺身份。后续补采成功时，以不覆盖历史证据的升级事件转为 `confirmed`。

### `provisional` 补采时限

已确认每个正式报告日最多补采一次，连续最多3个正式报告日：

- 每日尝试顺序固定为商品公开结构化详情主路径，然后是店铺分享链降级路径。
- 只有当日选定的正式快照消耗一次补采天数；同日 resume、force 补跑和辅助快照复用当日尝试，不重复计数。
- 任一次成功立即以审计事件从 `provisional` 升级为 `confirmed`，不再继续补采，也不改写旧快照。
- 连续3个正式日仍失败时转为 `exhausted`，退出深挖名额，但保留商品、分享短链、快照、错误分类和全部尝试历史。
- `exhausted` 仍不得参与跨店计数、店铺去重、弱店突破和严格同款竞争群。

### `exhausted` 重新激活规则

### 历史短链失效处理决策

- 只读可达性验证若返回过期/不可达，报告保留原始 `shareUrl`，显示 `share_link_expired`、验证时间和原因。
- 仅用户显式请求 `refresh_share_link` 时执行只读 Appium 补采；成功写入新快照/链接版本，失败写入 `share_link_refresh_failed` 与审计事件。
- 新链接只服务后续报告；旧快照、旧manifest和已生成历史HTML不可变，也不得用搜索URL或未校验重定向替代。
- `refresh_share_link` 由 Web、Skill、CLI 共用，作为原日报 Run 的子 Step 执行，沿用父 Run 上下文和审计链；不得另起脱离上下文的独立 Run。
- 同一父 Run、同一候选使用 `parentRunId + candidateId + operation` 幂等键；重复请求复用进行中或终态结果，不再次启动 Appium。
- 历史 HTML 刷新按钮只调用统一 Operations API 并展示子 Step 状态，不直接启动 Appium或改写历史 HTML。
- 历史 HTML 的状态查询采用有界定时轮询；终态、超时或页面关闭时停止，不新增 SSE 通道。
- 轮询节奏为前 3 次每 2 秒、之后每 5 秒、最长 5 分钟；超时记录 `refresh_status_timeout`。
- 关闭报告页面只停止前端轮询，后台刷新继续；重新打开后凭持久化 `stepId` 恢复查询。
- 运行中的刷新 Step 可通过 `cancel_refresh_share_link` 协作式取消并回收子进程树；终态不可撤销，取消请求和结果均审计。
- 协作取消等待 10 秒；无响应则强制终止子进程树并标记 `cancelled_forced`，记录原因和回收结果。
- 取消期间的部分剪贴板/重定向/页面片段只进隔离证据区，不生成新 `shareUrl` 或正式快照，旧链接继续保留。
- 隔离证据原始内容保留 30 天，到期仅保留 hash、类型、时间、关联 Step 和失败原因。
- 到期清理在每次日报 Run 开始前由协调器执行一次幂等维护 Step，失败只记审计，不阻塞 observe。
- 清理失败最多重试一次；仍失败标记 `maintenance_partial`，保留错误和待清理数量，继续 observe。
- `maintenance_partial` 作为日报顶部数据质量/维护警告展示，不改变候选结论或推荐区。
- 连续 3 个正式日报日出现时升级 `maintenance_degraded`，不阻塞日报；恢复成功清零并审计。
- 第一阶段告警仅显示在 Web 运营控制台和日报顶部，不接企业微信/钉钉；事件保留在统一审计流。
- Web“确认已读”只记录操作者、时间和备注，不改变告警状态或隐藏未恢复告警。
- 第一阶段确认不做角色区分，任何能打开 Web 的访问者都可提交；审计保留会话标识、时间和可选显示名/备注，不扩展其他写权限。
- 同一会话重复确认按 `alertId + browserSessionId` 幂等，只更新备注和最后确认时间。
- 告警确认与对应审计事件保留 365 天，到期按审计策略归档或清理。
- 归档确认仍可在 Web 只读查询并标记 `archived`，不可修改或重新触发原告警。
- 归档查询支持按日期范围、告警类型和候选 `candidateId` 筛选。
- 归档结果按时间倒序分页，每页 50 条，游标绑定筛选条件。
- 归档可按当前筛选导出全部字段，含原始备注/会话标识/审计引用；导出审计记录筛选、会话、时间和结果 hash，排除凭据、完整剪贴板、302 与设备参数。
- 第一阶段导出使用带 BOM 的 UTF-8 CSV，固定列顺序，嵌套字段为稳定 JSON 字符串，日期使用 Asia/Shanghai 格式。
- 文件名为 `competitor-alerts_{from}_{to}_{exportedAt}.csv`；日期范围使用 `YYYYMMDD`，导出时间使用 Asia/Shanghai 的 `YYYYMMDD-HHmmss`，空范围使用 `all`。
- CSV 仅本次下载时生成，不落盘、不支持重新下载；审计保留筛选、请求会话、时间、文件名和结果 hash。
- 单次导出最多 10,000 条；超限返回 `export_result_limit_exceeded` 和匹配总数，不生成部分 CSV。

已确认只有新证据或新能力才能开启一个新的三日补采周期：

- 允许触发：新店铺身份证据类型、采集器能力/schema 版本升级、或可审计的人工修复请求。
- 不允许触发：普通候选重新出现、新生成的分享短链、价格/销量变化、日常重跑或普通新快照。
- 每次重新激活保存 `reactivationTrigger` 和触发证据指纹，保留上一个周期的 `exhausted` 状态和失败原因，新周期不回写旧快照。

## 待继续验证

- 店铺稳定 `shopId`：优先调查商品公开结构化详情，店铺分享链作为降级路径，店铺展示名只能是临时身份。
- 不同分辨率、字体缩放、抖音版本和分享面板样式下的结构断言。
- 短链过期或风控响应时的错误分类与有界重试。

## 相关笔记

- [[../Decision Map]]
- [[../Run Log]]
- [[Compass Sales Data]]
