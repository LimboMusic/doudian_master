# 手机抖音 / 抖店 App 自动化模块

在 **Android 真机** 上通过 **Appium 2 + UiAutomator2** 驱动 **抖音** App，与仓库内 **抖店 Web 后台（Playwright）** 并行，不作为其替代品。

**设计/合规/路线图**：与本目录同级的 **`01-`～`09-` 主题文档**（亦见 [上级导读](../README.md)）。**AI 写码约定**：[`../../code/mobile-douyin-app/README.md`](../../code/mobile-douyin-app/README.md)。

---

## 快速开始

### 1. 一次性环境

| 项 | 要求 |
|----|------|
| Node | `>= 20` |
| Android SDK | Android Studio 安装 **Platform-Tools**；`adb devices` 为 `device` |
| Appium 2 | `appium driver install uiautomator2` |
| 手机 | 已装抖音；开启 USB 调试 |

**`ANDROID_HOME`**：Appium 建会话必需。推荐用下方 `npm run mobile:dev`（自动注入 SDK 路径）；或永久设置：

```text
ANDROID_HOME=C:\Users\<你>\AppData\Local\Android\Sdk
ANDROID_SDK_ROOT=%ANDROID_HOME%
```

并将 `%ANDROID_HOME%\platform-tools` 加入 **Path**（否则终端无 `adb` 命令）。

### 2. 启动（推荐一条命令）

在仓库根目录：

```bash
npm run mobile:dev
```

等价于：

- 注入 `ANDROID_HOME`（探测 `%LOCALAPPDATA%\Android\Sdk` 等）
- 启动 **Appium**（输出写入 `.data/mobile-appium-process.log`，终端仍可见）
- 启动 **Web 控制台**：API `http://127.0.0.1:3847` + Vite `http://127.0.0.1:5173`

### 3. 跑商城演示

浏览器打开：**http://127.0.0.1:5173/mobile/mall-demo**（或侧栏 **「手机 · 商城演示」**）

1. 填搜索词（默认「玩偶」）
2. **开始任务**
3. 观察步骤、截屏流、操作记录；失败时看 **报错信息** 与诊断区块
4. **请求停止** 可取消任务（见下文「停止任务」）

仅控制台、自行起 Appium 时：

```bash
npm run ui:dev
# 另开终端：appium（需已设置 ANDROID_HOME）
```

---

## 代码与脚本落点

| 路径 | 说明 |
|------|------|
| `src/mobile/config.ts` | `MOBILE_*` 环境变量 |
| `src/mobile/types.ts` | SSE 载荷、步骤 `MOBILE_MALL_DEMO_STEP_DEFS` |
| `src/mobile/mall-demo-flow.ts` | 商城演示主流程（Appium 会话 + 步骤） |
| `src/mobile/parse-products.ts` | 从 `pageSource` 启发式解析商品 |
| `src/mobile/page-diagnostics.ts` | 失败时 XPath 探测、控件树摘要、保存 XML |
| `src/mobile/device-logs.ts` | 关键步骤拉取 logcat 摘要 |
| `src/server/mobile-routes.ts` | REST + SSE：`/api/mobile/jobs/*` |
| `src/server/mobile-appium-log-tail.ts` | 尾随 Appium 进程日志并推送到 SSE |
| `web/src/pages/MobileMallDemoPage.tsx` | 商城演示页 UI |
| `scripts/mobile-dev.mjs` | `mobile:dev`：SDK 环境 + Appium + `ui:dev` |
| `scripts/run-appium-with-log.mjs` | Appium 子进程，写 `.data/mobile-appium-process.log` |
| `scripts/run-with-android-sdk.mjs` | 通用：为子命令注入 `ANDROID_HOME` |

演示流程步骤（与 UI 一致）：连接 Appium → 启动抖音 → 商城 Tab → 打开搜索 → 输入 → 提交 → 等待列表 → **搜索结果页点「商品」Tab** → 解析商品 → **点第一个商品卡并滑动** → 再解析。

---

<a id="mobile-douyin-code-standards"></a>

## 代码规范与编程注意点

以下为 **本模块（Appium + 控制台）** 特有约定；通用 TypeScript 仍见 [general/code/typescript.md](../../../general/code/typescript.md)。

### 目录与职责

- **流程与业务** 放在 `src/mobile/`；**HTTP/SSE** 放在 `src/server/mobile-routes.ts`（及 `mobile-appium-log-tail.ts`）；**演示 UI** 在 `web/src/pages/MobileMallDemoPage.tsx`。勿把 Appium 细节散落到无关目录。
- **配置只读环境变量**：通过 `config.ts` 暴露 `mobile*()` 读取器；不要在源码中写死设备序列号、测试账号、Cookie。
- **产物只写 `.data/`**（如 `mobile-job-artifacts`、`mobile-appium-process.log`）；路径已在 `.gitignore` 的勿提交。

### 步骤定义（必须三方同步）

1. `src/mobile/types.ts`：`MobileStepId` 联合类型 + `MOBILE_MALL_DEMO_STEP_DEFS`（顺序即执行顺序）。
2. `web/src/pages/MobileMallDemoPage.tsx`：`STEP_ORDER` 的 id/文案与后端一致。
3. `src/server/mobile-routes.ts`：`initStepSnapshot` 依赖同一 `MOBILE_MALL_DEMO_STEP_DEFS`。

新增/改名步骤时 **三处一起改**，否则控制台步骤列表与 SSE 会错位。

### Appium / WebdriverIO 行为

- **禁止**在步骤执行期间用 `setInterval` 叠加 `takeScreenshot`（会塞满 Appium 队列）。现状为：串行截屏循环 + **步骤内 pause**。
- **长等待必须可取消**：固定 `d.pause(3000)` 类调用改为 `interruptiblePause`；`waitForDisplayed` 长超时改为分段 `waitDisplayedWithCancel`，并在循环里 `throwIfStop(shouldStop)`。
- **`remote()` / 单次超大 `getPageSource`** 无法中途取消；停止请求会在该调用结束后生效。
- 会话性能相关：`updateSettings`（如 `ignoreUnimportantViews`、`compressScreenshots`）集中处理；改前确认对当前抖音版本的兼容性。

### 选择器 / 抖音 UI

- 抖音 **版本与主题** 变化快：同一流程准备 **多条备选选择器**（`tryClickOne` 模式），失败信息要可读。
- 拼接 XPath 时若含用户输入（搜索词、价格串），必须 **转义或规整**（参见 `xpathSafeFragment`），防 XPath 注入与解析失败。
- **商品列表** 可能是 WebView 或混排 Tab：流程上已要求点「商品」Tab；仍失败时以 **`error-*-list-region.xml`** 为准改 XPath，勿凭单台真机写死坐标为主方案。

### 日志与错误

- 流程日志通过 `log(\`[mobile] …\`)` 写入 SSE，便于操作记录检索。
- **每步成功** 后：`getPageSource()` → `.data/mobile-job-artifacts/<jobId>/step-<id>.xml`（整页 hierarchy），并写 **`step-<id>.meta.json`**（节点数、字节数、列表锚点等）；SSE 附带 **控件树摘要**（行数可调）。详见 [page-xml-and-logs/README.md](../../code/mobile-douyin-app/page-xml-and-logs/README.md)。
- 用户取消使用统一文案 **`任务已取消`**（`TASK_CANCELLED_MSG`），外层 catch 单独处理，**不要**走成普通 `error` 截图逻辑（除非你需要区分）。
- 新增 **SSE `error` 字段** 时：同步修改 `src/mobile/types.ts`、`web/src/lib/mobile-job-stream.ts`，并确认 `broadcastMobile` / `replayMobileSse` 能透传。

### 失败诊断

- 步骤失败时优先复用 **`failWithArtifacts` + `capturePageDiagnostics`**；列表区域片段由 `page-diagnostics.ts` 统一截取，避免各处手写 `getPageSource` 保存逻辑分叉。

### 前端展示

- 报错卡片上的 **产物路径**：优先用接口返回字段；缺失时用 `jobId` + `stepId` 推导默认路径，便于用户打开磁盘文件。

### 合规与安全

- 变更 **自动化行为**（搜索、点击、滑动频率）前阅读 [01-boundaries.md](./01-boundaries.md)、[02-threat-model.md](./02-threat-model.md)。
- 文档与日志 **禁止** 指导绕过风控、批量骚扰或明显违反平台条款的操作。

### Windows / 本地脚本

- `npm run mobile:dev` 依赖 **`scripts/mobile-dev.mjs`** 正确传递子进程参数；在 Windows 上 **勿** 用易被拆碎的 `shell` + 多段 `npm run` 无引号拼接（历史上曾导致 `run` 非命令）。
- Appium 子进程通过 **`run-appium-with-log.mjs`** 写日志文件，供 `mobile-appium-log-tail` 尾随；单独手动启动 `appium` 时页面 **无** `[appium]` 日志。

---

## npm 脚本

| 命令 | 作用 |
|------|------|
| `npm run mobile:dev` | **推荐**：Appium + 本地控制台（含 ANDROID_HOME） |
| `npm run ui:dev` | 仅 API + Vite（需自行另开 `appium`） |

---

## 环境变量

| 变量 | 默认 | 说明 |
|------|------|------|
| `MOBILE_ANDROID_SDK` | （自动探测） | 覆盖 Android SDK 根目录 |
| `MOBILE_APPIUM_HOST` | `127.0.0.1` | Appium 地址 |
| `MOBILE_APPIUM_PORT` | `4723` | Appium 端口 |
| `MOBILE_APPIUM_PATH` | `/` | Appium base path |
| `MOBILE_UDID` | （第一台） | 多设备时指定 `adb devices` 序列号 |
| `MOBILE_DOUYIN_APP_PACKAGE` | `com.ss.android.ugc.aweme` | 抖音包名 |
| `MOBILE_DOUYIN_APP_ACTIVITY` | （空） | 可选启动 Activity |
| `MOBILE_SCREEN_MS` | `3000` | 步骤间隙截屏轮询间隔（ms）；**步骤执行中会暂停截屏** |
| `MOBILE_SCREEN_QUALITY` | `45` | UiAutomator2 压缩截屏 JPEG 质量（1–100） |
| `MOBILE_STEP_HIERARCHY_LOG_LINES` | `50` | 每步成功后 SSE 中控件摘要最大行数（10–200） |
| `MOBILE_STEP_SAVE_LIST_REGION` | （空） | `1`/`true`/`yes` 时每步额外落盘 `step-*-list-region.xml`（体积可能较大） |

---

## 控制台日志（操作记录）

任务运行后，页面 **操作记录** 会合并三类前缀（完整 Appium 刷屏仍在 `mobile:dev` 终端）：

| 前缀 | 来源 |
|------|------|
| `[mobile]` | `mall-demo-flow.ts` 流程日志 |
| `[appium]` | 尾随 `.data/mobile-appium-process.log`（过滤 HTTP/错误/会话/队列等，**不含** Base64 截屏体） |
| `[logcat]` | 建连后、步骤失败时从设备拉取的摘要 |

订阅开始时会有一行：`已订阅 Appium 重要日志…`。

**前提**：须用 `npm run mobile:dev` 启动（单独在终端跑 `appium` 不会写共享日志文件）。

---

## 停止任务

- 页面点击 **请求停止** → `POST /api/mobile/jobs/:jobId/stop` → `stopRequested = true`
- 流程在 **`interruptiblePause` / `waitDisplayedWithCancel` / 每步 `run()` 入口** 检查取消，一般 **1～2 秒内** 响应
- 取消后 SSE 推送 `end`（`ok: false`），日志含 `[mobile] 已按请求停止`
- **边界**：若正阻塞在单次 `remote()` 建连、超长 `getPageSource` / `takeScreenshot`，需等该 Appium 调用返回后才能退出

---

## 性能说明

- 截屏为 **串行**，且 **步骤执行期间暂停**，避免 Appium 命令队列堆积（历史上曾出现 100+ `getScreenshot` 排队导致每步极慢）
- 默认 **3s** 一轮间隙截屏；可加大 `MOBILE_SCREEN_MS`
- 会话启用 `compressScreenshots`、`disableWindowAnimation` 等设置
- 每步成功会 **`getPageSource()`** 并落盘 `step-*.xml` / `*.meta.json`；提高 `MOBILE_STEP_HIERARCHY_LOG_LINES` 或开启 `MOBILE_STEP_SAVE_LIST_REGION` 会增大磁盘与 SSE 体积

端口占用（`3847` / `5173` / `4723`）：结束旧 `mobile:dev` 或 `taskkill` 对应 `node`/`appium` 后再启。

---

## 失败诊断与产物

任一步失败（尤其 **`random_click`**）时，除 PNG 截屏外还提供：

| 产物 | 路径（相对仓库根） |
|------|-------------------|
| 报错截屏 | `.data/mobile-job-artifacts/<jobId>/error-<stepId>.png` |
| 控件树 XML（整页 hierarchy） | `.data/mobile-job-artifacts/<jobId>/error-<stepId>.xml` |
| **每步成功** 时的整页 hierarchy | `.data/mobile-job-artifacts/<jobId>/step-<stepId>.xml` |
| **每步成功** 时的元数据（节点数、字节数、列表锚点等） | `.data/mobile-job-artifacts/<jobId>/step-<stepId>.meta.json` |
| **列表区域片段**（从 RecyclerView/WebView/列表 resource-id 锚点起截取，至多约 20 万字符） | `.data/mobile-job-artifacts/<jobId>/error-<stepId>-list-region.xml` |
| **每步** 列表片段（可选，`MOBILE_STEP_SAVE_LIST_REGION`） | `.data/mobile-job-artifacts/<jobId>/step-<stepId>-list-region.xml` |

页面 **报错信息** 卡片展示：

- **控件 / XPath 诊断**：内含 **列表区域 XML 正文**（约前 1.2 万字符；完整见 `*-list-region.xml`）、各 XPath 命中数、上一步解析商品样本、`text`/`content-desc`/`resource-id` 摘要
- **控件树 XML**、**列表片段** 文件路径（可直接用 Appium Inspector 打开 `*-list-region.xml` 看商品行结构）

`random_click` 会依次尝试：**价格/销量类 XPath** → **按解析价格（含数字片段）** → **关闭 ignoreUnimportantViews 再匹配** → **上滑列表 2 次并重试** → **RecyclerView 首行可点控件兜底**。仍失败时用 **`error-random_click.xml`** 校准（列表常为 WebView/自定义图层）。

Appium 全量进程日志：`.data/mobile-appium-process.log`（已在 `.gitignore`）。

---

## 常见问题

| 现象 | 处理 |
|------|------|
| `adb: command not found` | 将 `…\Android\Sdk\platform-tools` 加入用户 Path，重开终端 |
| `Neither ANDROID_HOME nor ANDROID_SDK_ROOT` | 使用 `npm run mobile:dev`，或设置 `MOBILE_ANDROID_SDK` |
| `npm run mobile:dev` 报 `'run' 不是内部命令` | 已修复：使用 `scripts/mobile-dev.mjs` 正确传参；拉最新代码 |
| `EADDRINUSE` 3847/5173 | 关掉旧 `mobile:dev` 或结束占用端口的进程 |
| 终端有 Appium 日志、页面没有 `[appium]` | 必须用 `mobile:dev` 启动，不要单独 `appium` |
| `random_click` 找不到条目 | 看报错诊断 + `error-random_click.xml`；确认是否 WebView；可改 `list-fallback.ts` 中的兜底 XPath |
| 点了停止仍很久才停 | 等待当前 Appium 调用结束；见「停止任务」边界 |

---

## 模块目标与非目标（摘要）

**目标**：在本地 Web 控制台编排、触发、观察手机自动化（步骤、截屏、日志、失败快照）。详见 [06-scenarios.md](./06-scenarios.md)、[07-integration-with-console.md](./07-integration-with-console.md)。

**非目标**：逆向/破解、骚扰爬私、违反平台条款的操作手册。详见 [01-boundaries.md](./01-boundaries.md)、[02-threat-model.md](./02-threat-model.md)。

**技术栈**：Android 真机 + Appium 2 + UiAutomator2 + Node（WebdriverIO）。详见 [04-automation-stack.md](./04-automation-stack.md)。

---

## 相关文档

- UI 规格：[09-mall-demo-ui-spec.md](./09-mall-demo-ui-spec.md)
- 实现索引：[src/mobile/README.md](../../../../src/mobile/README.md)
- 仓库本地验证纪律：根目录 `.cursor/rules/local-mcp-validation.mdc`（Web 端 MCP；手机端以 Appium + 本页流程为准）
