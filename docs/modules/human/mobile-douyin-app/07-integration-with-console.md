# 07：与本地控制台（Express + React）的集成演进

## 现状（抖店 Web）

根目录 [README.md](../../../../README.md) 描述：`src/server/main.ts` 通过子进程执行 `src/cli.ts`，复用 `listFeatures` / `getFeature`，日志经 SSE 推送到 `web/` 前端。该模型适合 **「一次任务、进程结束」** 的浏览器自动化。

## 手机自动化对运行时的新要求

- **长会话**：Appium server 与 `driver` 会话通常常驻，直到显式 `quit`；与「spawn 一次 CLI 即退出」不同。
- **单设备互斥**：同一时刻多任务争用同一台手机会导致点击错乱，需要 **队列或锁**。
- **设备状态**：息屏、USB 断开、App 被系统杀进程等，需要健康检查与可恢复策略。

因此建议将手机子系统视为 **独立服务边界**，通过清晰 API 与控制台集成，而非简单把 Appium 塞进现有 `spawnCli` 的同一代码路径。

## 目标架构（演进）

```mermaid
flowchart TB
  subgraph today [现有抖店Web]
    cli[src/cli.ts]
    pw[Playwright]
    feat[FeatureModule]
    cli --> pw --> feat
  end
  subgraph mobile [拟新增手机App]
    ui[web控制台或新页面]
    api[Express新路由或独立进程]
    bridge[Appium会话ADB]
    device[Android设备抖音或抖店App]
    ui --> api --> bridge --> device
  end
  today -.->|"订单发货等优先Web"| mobile
```

### 组件职责（建议）

| 层 | 职责 |
|----|------|
| **web/** | 设备列表、任务表单、日志时间线、开始/暂停/终止；可选展示步骤解析（类比 `__JOB_STEP__`，见 [feature-progress-ui.md](../../../frontend/code/feature-progress-ui.md)）。 |
| **api** | `POST /api/mobile/jobs` 创建任务；`GET /api/mobile/jobs/:id/stream` SSE；`GET /api/mobile/devices` 列出 `adb` 设备；鉴权维持 **127.0.0.1** 默认同现有本地控制台。 |
| **bridge** | 维护 Appium 连接、安装 driver 依赖、执行脚本步骤、捕获异常与附件路径。 |
| **device** | 真机或模拟器上的目标 App。 |

### 与 `FeatureModule` 的关系（推荐方案 B）

- **新建** `src/mobile/`（或 `src/appium/`）存放会话管理、步骤库、场景编排。
- `src/features/` 继续只承载 **Playwright** 逻辑；若某产品功能需「一键：先 Web 后 App」，可在 **应用层编排** 两次调用，而不是合并 `run` 签名。

方案 A（把 `driver` 塞进 `FeatureRunContext`）可行但耦合度高，易导致类型与启动路径混乱；本模块文档 **不推荐** 作为默认。

## 日志与产物

- 与现有 UI job 类似：按 `jobId` 写入 `.data/` 下子目录（录屏、Appium log、控件树 dump）。
- **勿**将含用户消息、订单地址的文件提交到 git。

## 安全

- 控制台默认仅本机访问；若未来绑定 LAN，需补充 token 与 HTTPS 说明。
- ADB 无线调试开放端口时注意网络隔离。
