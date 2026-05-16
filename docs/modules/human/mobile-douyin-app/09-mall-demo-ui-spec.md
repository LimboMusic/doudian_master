# 09：抖音商城演示（Appium + Web 实时画面）实现说明

> **已实现**：后端 `src/mobile/` + `src/server/mobile-routes.ts`，前端 `/mobile/mall-demo`；源码索引见 [src/mobile/README.md](../../../../src/mobile/README.md)。

## 目标行为

1. 连接本机 **Appium 2**（默认 `http://127.0.0.1:4723/`）+ **UiAutomator2**，激活 **抖音** App。
2. 点击底部 **「商城」** tab → 打开搜索 → 输入关键词 → 提交搜索 → 在结果页点 **「商品」** Tab。
3. 解析当前列表 **pageSource** 中商品线索（含 `¥` 的节点等启发式规则）。
4. **点击第一个**匹配的商品价签/卡片（按 XPath 候选顺序取 `index=0`），随后 **上滑屏幕约 2 次**（列表或详情内滑动）。
5. Web 页通过 **SSE** 接收：`log`、`step`（流程状态）、`frame`（PNG base64 轮询截屏，实现「准实时」画面）、`products`、`error`（含 stack、stepId、截图路径与可选 base64）、`end`。

## 依赖

```bash
npm install webdriverio --save
```

本机另需：**Android SDK platform-tools（adb）**、已连接真机、`appium` 与 driver `uiautomator2` 已安装并启动。

## 环境变量（建议）

| 变量 | 说明 |
|------|------|
| `MOBILE_APPIUM_HOST` | 默认 `127.0.0.1` |
| `MOBILE_APPIUM_PORT` | 默认 `4723` |
| `MOBILE_APPIUM_PATH` | 默认 `/` |
| `MOBILE_UDID` | 多设备时指定 `adb devices` 序列号 |
| `MOBILE_DOUYIN_APP_PACKAGE` | 默认 `com.ss.android.ugc.aweme` |
| `MOBILE_DOUYIN_APP_ACTIVITY` | 可选；不填则依赖 `activateApp` |
| `MOBILE_SCREEN_MS` | 截屏推送间隔 ms，默认 `800` |

## 新增文件（路径清单）

| 路径 | 职责 |
|------|------|
| `src/mobile/types.ts` | `MobileStreamPayload`、`MobileProductItem`、`MobileStepId` |
| `src/mobile/config.ts` | 读取上述 env |
| `src/mobile/parse-products.ts` | `parseProductsFromPageSource(xml)` 启发式解析 |
| `src/mobile/mall-demo-flow.ts` | `runDouyinMallDemoFlow(...)`：WebdriverIO `remote`、步骤、截图循环、错误截图落盘 `.data/mobile-job-artifacts/<jobId>/` |
| `src/server/mobile-routes.ts` | `registerMobileRoutes(app)`：`POST /api/mobile/jobs/mall-demo`、`GET /api/mobile/jobs/:id/stream`、`POST /api/mobile/jobs/:id/stop`；内存 job 表 + `lastFrame` 给新 SSE 客户端 |
| `src/server/main.ts` | `import { registerMobileRoutes } from "./mobile-routes.js"` 并调用 |
| `web/src/lib/mobile-job-stream.ts` | `EventSource` 解析 JSON，回调 `onPayload` |
| `web/src/pages/MobileMallDemoPage.tsx` | 左侧流程步骤、右侧实时图、下方日志与商品表、错误区 |
| `web/src/App.tsx` | 路由 `/mobile/mall-demo` |
| `web/src/layouts/AdminShell.tsx` | 侧栏增加「手机 · 商城演示」 |
| `web/src/api/client.ts` | `postMobileMallDemoJob` |

## 服务端要点

- **与现有 `JobRecord` 分离**：新 `MobileJobRecord`（`sse`、`chunks`、`lastFrame`、`steps`、`ended`、`disposeDriver`）。
- **单任务互斥**：若已有运行中 mobile job，返回 409 或排队策略（文档推荐 409 + 提示）。
- **SSE `data:`**：每条为 `JSON.stringify` 的 `MobileStreamPayload`（与现有 `log`/`end` 兼容扩展）。
- **错误**：`try/catch` 每步设置 `stepId`；`await driver.takeScreenshot()` 写入 `error-<stepId>.png`；`stack` 原样下发；可选从 `stack` 用正则提取 `src/mobile/[^:]+\.ts:\d+` 作为 `locationHint`。
- **流程提示**：维护 `steps: Record<id, {label,status}>`，每步 `running` → `done` / `error` 时广播 `{type:'step', steps}`。
- **进程退出**：`SIGINT`/`SIGTERM` 时 `driver.deleteSession()`。

## 前端要点

- 大图：`useState` 存最新 `frame.pngBase64`，`<img src={data:image/png;base64,...} />`。
- 步骤：根据 `steps` 渲染列表（`pending` 灰、`running` 高亮、`done` 勾、`error` 红）。
- 日志：`type==='log'` 追加文本区。
- 商品：`type==='products'` 填表。
- 错误：展示 `message`、`stack`、`stepId`、`screenshotRelPath`；若有 `screenshotPngBase64` 显示缩略图。

## 选择器（需在真机校准）

在 `mall-demo-flow.ts` 内用 **顺序回退**（多组 `try` 或存在性检测）：

- 商城 tab：`android=new UiSelector().text("商城")` → `descriptionContains("商城")` → `//*[@text="商城"]`。
- 搜索：`descriptionContains("搜索")` / `textContains("搜索")` / 放大镜 `content-desc`。
- 输入框：`className("android.widget.EditText")` 首个可见。
- 提交：`pressKeyCode(66)`（ENTER）或点击「搜索」文字。

**版本差异大**：首次接入务必用 Appium Inspector 校准。

## 验收

1. `npm run ui:dev`，打开 `/mobile/mall-demo`，点「开始」。
2. Appium + 手机已就绪时：画面约 1fps 刷新、步骤推进、商品表非空（视当前屏 XML）。
3. 人为拔掉 USB 或杀 Appium：出现 `error` 事件 + 截图路径 + stack。

完成代码落地后，可将本文件顶部增加「已实现」链接到 `src/mobile/README.md`（若新增）。
